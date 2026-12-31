import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { codeHash, createKeyring, sameCode } from './keys.js';
import { createPrivacy } from './privacidade.js';
import { createRooms } from '../public/js/rooms.js';
import { cleanEmail } from './contas.js';
import { createBookings } from './marcacoes.js';
import { createIce } from './ice.js';
import { createDrafts } from './rascunhos.js';
import { createResume } from './continuar.js';
import { CONSENT } from '../public/js/shared.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg',
};
const MOUNTS = [
  ['/vendor/three/', join(ROOT, 'node_modules/three/build')],
  ['/vendor/alegreya/', join(ROOT, 'node_modules/@fontsource/alegreya/files')],
  ['/vendor/alegreya-sans/', join(ROOT, 'node_modules/@fontsource/alegreya-sans/files')],
  ['/', join(ROOT, 'public')],
];
const PAGES = {
  '/': '/index.html',
  ...Object.fromEntries(['entrar', 'sessao', 'painel', 'frases', 'praticar', 'casos', 'guia', 'marcar', 'marcacao', 'agenda', 'privacidade', 'rascunhos'].map((p) => [`/${p}`, `/${p}.html`])),
};
const HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

const TRY_WINDOW_MS = 15 * 60 * 1000;
const MAX_TRIES = 10;
const LOGIN_DAYS = 30;
const BODY_LIMIT = 32 * 1024;
const LIMITS = { '/api/negocio/foto': 600 * 1024, '/api/negocio/privacidade': 100 * 1024 };
const MAIL_WINDOW_MS = 60 * 60 * 1000;
const MAILS_PER_ADDRESS = 3;
const MAILS_PER_IP = 10;
const MAX_MESSAGES_PER_SECOND = 150;
// Uma ligação que não responde a dois avisos seguidos é dada como caída: 10 a 15 segundos.
const HEARTBEAT_MS = 5000;
const MISSED_BEATS = 2;
// O painel pergunta de 6 em 6 segundos; num separador escondido, o navegador só deixa uma vez por minuto.
const PANEL_MS = 15000;
const PANEL_AWAY_MS = 70000;
const REMIND_MS = 10 * 60 * 1000;

function resolveFile(pathname) {
  const path = PAGES[pathname] ?? pathname;
  const [prefix, dir] = MOUNTS.find(([p]) => path.startsWith(p));
  const file = normalize(join(dir, path.slice(prefix.length)));
  return file.startsWith(dir + sep) ? file : null;
}

async function readJson(req, limit = 4096) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > limit) throw new Error('demasiado grande');
  }
  return JSON.parse(body || '{}');
}

/**
 * @param accounts contas de terapeuta (lib/contas.js); sem elas, vale só o código geral
 * @param booking onde ficam as marcações e como seguem os emails; sem isso, o site não aceita marcações
 */
export function createApp(env = process.env, access = {}, { accounts = null, booking = null } = {}) {
  const production = env.NODE_ENV === 'production';
  // ACCESS_CODE, quando existe, substitui o código gerado.
  const accessCode = env.ACCESS_CODE?.trim() || '';
  const accessHash = !accessCode && production ? access.codeHash || '' : '';
  const closed = production && !accessCode && !accessHash;
  const codeIsRight = (code) =>
    accessCode ? sameCode(code, accessCode) : !accessHash || sameCode(codeHash(code), accessHash);
  const secret = env.SESSION_SECRET || randomBytes(32).toString('hex');
  const keys = createKeyring(secret);
  const resume = createResume(secret);
  const rooms = createRooms({ resume });
  const iceServers = createIce(env);
  const tries = new Map();
  const mails = new Map();
  const bookings = booking && createBookings({
    ...booking,
    links: {
      site: () => `${booking.site}/`,
      agenda: () => `${booking.site}/agenda`,
      booking: (id) => `${booking.site}/marcacao#${id}.${keys.sign(id, 'marcacao')}`,
      newSession: (start) => keys.create(start).id,
      lasts: (id, until) => parseInt(id.split('-')[1], 36) * 1000 > until,
      session: (id) => {
        const guestKey = keys.sign(id, 'guest');
        return { id, hostKey: keys.sign(id, 'host'), guestKey, guestUrl: `${booking.site}/sessao#${id}.c.${guestKey}` };
      },
    },
  });

  const drafts = env.GEMINI_API_KEY?.trim() ? createDrafts({ key: env.GEMINI_API_KEY.trim() }) : null;
  const privacy = booking && createPrivacy({ store: booking.store });

  if (closed) console.warn('Código de terapeuta em falta: não é possível abrir sessões.');
  if (production && !env.SESSION_SECRET) console.warn('SESSION_SECRET em falta: os convites perdem-se ao reiniciar.');

  const json = (res, status, body) => {
    res.writeHead(status, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  // Muda com o código: trocar o código termina a entrada em todos os aparelhos.
  const codeMark = `${accessCode && codeHash(accessCode)}${accessHash}`;
  const tokenSign = (expires) => keys.sign(`${expires}:${codeMark}`, 'terapeuta');

  const accountSign = (expires, id, epoch) => keys.sign(`${expires}:${id}:${epoch}`, 'conta');

  async function tokenOk(token) {
    const parts = String(token ?? '').split('.');
    if (!(parseInt(parts[0], 36) * 1000 > Date.now())) return false;
    if (!accounts) return parts.length === 2 && sameCode(parts[1], tokenSign(parts[0]));
    const [expires, id, epoch, sign] = parts;
    return parts.length === 4 && sameCode(sign, accountSign(expires, id, epoch)) && accounts.isCurrent(id, Number(epoch));
  }

  /** Sem contas há só um código, e quem o tem é o dono. */
  const isOwner = async (token) => !accounts || accounts.isOwner(String(token).split('.')[1]);

  // O alojamento acrescenta o endereço real no fim deste cabeçalho.
  const ipOf = (req) => req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress;

  /** Conta pedidos de email. Não distingue se a conta existe. */
  function mayMail(...limits) {
    const now = Date.now();
    const list = limits.map(([key, max]) => {
      const seen = mails.get(key);
      return { key, max, ...(seen && now - seen.at < MAIL_WINDOW_MS ? seen : { count: 0, at: now }) };
    });
    if (list.some((l) => l.count >= l.max)) return false;
    for (const { key, count, at } of list) mails.set(key, { count: count + 1, at });
    return true;
  }

  /** Registo e recuperação: um código novo segue para o email. */
  async function sendCode(req, res, body, create) {
    if (!accounts) return json(res, 404, { error: 'As contas ainda não estão ligadas neste site.' });
    const email = cleanEmail(body.email);
    if (!email) return json(res, 400, { error: 'Confirme o email: parece incompleto.' });
    const ip = ipOf(req);
    if (create) {
      const tried = tries.get(ip);
      const count = tried && Date.now() - tried.at < TRY_WINDOW_MS ? tried.count : 0;
      if (count >= MAX_TRIES) return json(res, 429, { error: 'Demasiadas tentativas. Espere 15 minutos e volte a tentar.' });
      if (closed) return json(res, 503, { error: 'Falta definir o código de autorização no servidor.' });
      if (!codeIsRight(String(body.invite ?? '').trim())) {
        tries.set(ip, { count: count + 1, at: count ? tried.at : Date.now() });
        return json(res, 403, { error: 'O código de autorização não está certo.' });
      }
    }
    if (!mayMail([`email:${email}`, MAILS_PER_ADDRESS], [`ip:${ip}`, MAILS_PER_IP])) {
      return json(res, 429, { error: 'Já foram pedidos vários códigos. Veja o correio não solicitado, ou tente daqui a uma hora.' });
    }
    const sending = accounts.sendCode(email, { create });
    if (!create) {
      // Responde já e sempre o mesmo, para não revelar quem tem conta.
      sending.catch((err) => console.error('Recuperação:', err.message));
      return json(res, 200, { sent: true });
    }
    try { await sending; } catch (err) {
      console.error('Registo:', err.message);
      return json(res, 503, { error: 'Não foi possível enviar o email. Tente de novo dentro de momentos.' });
    }
    json(res, 200, { sent: true });
  }

  async function login(req, res, body) {
    if (closed && !accounts) return json(res, 503, { error: 'Falta definir o código de terapeuta no servidor.' });
    const ip = ipOf(req);
    const seen = tries.get(ip);
    const recent = seen && Date.now() - seen.at < TRY_WINDOW_MS ? seen : { count: 0, at: Date.now() };
    if (recent.count >= MAX_TRIES) {
      return json(res, 429, { error: 'Demasiadas tentativas. Espere 15 minutos e volte a tentar.' });
    }
    const code = String(body.code ?? '').trim();
    const email = cleanEmail(body.email);
    const account = accounts && email ? await accounts.enter(email, code) : null;
    if (accounts ? !account : !codeIsRight(code)) {
      tries.set(ip, { count: recent.count + 1, at: recent.at });
      return json(res, 403, { error: accounts ? 'O email ou o código não estão certos. Se ainda não criou conta, escolha “Criar conta”.' : 'O código de terapeuta não está certo.' });
    }
    tries.delete(ip);
    const expires = Math.floor((Date.now() + LOGIN_DAYS * 24 * 60 * 60 * 1000) / 1000).toString(36);
    json(res, 200, {
      token: account
        ? `${expires}.${account.id}.${account.epoch}.${accountSign(expires, account.id, account.epoch)}`
        : `${expires}.${tokenSign(expires)}`,
    });
  }

  const therapist = {
    '/api/sessoes': () => {
      const { id, host, guest, group } = keys.create();
      return { id, hostKey: host, guestKey: guest, groupKey: group };
    },
    '/api/estado': ({ ids, away }) => ({
      sessions: Object.fromEntries((Array.isArray(ids) ? ids.slice(0, 200) : []).map((id) => {
        rooms.watch(String(id), away === true ? PANEL_AWAY_MS : PANEL_MS);
        return [String(id), rooms.status(String(id))];
      })),
    }),
    // Só para o teste do painel: numa sessão, estes dados seguem com as boas-vindas.
    '/api/ligacao': async () => ({ ice: await iceServers() }),
    '/api/continuar': ({ code }) => {
      const found = resume.open(code);
      return found ? { objects: found.objects } : { error: 'Este código não está completo ou não é deste site.' };
    },
    '/api/acao': ({ id, key, action, pid, part }) => {
      if (keys.check(id, 'host', key) !== 'ok') return null;
      rooms.act(id, action, pid, part);
      return { session: rooms.status(id) };
    },
  };

  /** O que o cliente pode fazer sem conta. */
  const visitor = {
    '/api/servicos': () => bookings.publicInfo(),
    '/api/vagas': ({ service }) => bookings.slots(String(service)),
    '/api/marcar': (body, req) => {
      const email = cleanEmail(body.email);
      if (!mayMail([`marcar:${email}`, MAILS_PER_ADDRESS], [`marcar-ip:${ipOf(req)}`, MAILS_PER_IP])) {
        throw Object.assign(new Error('Já fez vários pedidos. Tente daqui a uma hora.'), { status: 429 });
      }
      return bookings.request(body);
    },
    '/api/marcacao': ({ id, key, cancel, days, move }) => {
      if (!sameCode(key ?? '', keys.sign(String(id), 'marcacao'))) throw Object.assign(new Error('Esta ligação não é válida.'), { status: 404 });
      if (days === true) return bookings.slotsToMove(String(id));
      if (move) {
        if (!mayMail([`mudar:${id}`, MAILS_PER_ADDRESS])) throw Object.assign(new Error('Já mudou várias vezes. Tente daqui a uma hora.'), { status: 429 });
        return bookings.moveByClient(String(id), Number(move));
      }
      return cancel === true ? bookings.cancelByClient(String(id)) : bookings.view(String(id));
    },
  };
  const manage = {
    '/api/negocio': ({ business }) => (business ? bookings.save(business) : bookings.settings()),
    '/api/negocio/foto': ({ photo }) => bookings.savePhoto(photo),
    '/api/negocio/privacidade': (body) => (body.text !== undefined || body.restore ? privacy.save(body) : privacy.settings()),
    '/api/agenda': () => bookings.list(),
    '/api/agenda/vagas': ({ from, to }) => bookings.calendar(String(from), String(to)),
    '/api/agenda/avisos': () => bookings.waiting(),
    '/api/agenda/acao': ({ id, action }) => bookings.act(String(id), action),
  };

  const writing = {
    '/api/rascunho': () => drafts.last(),
    '/api/rascunho/pedir': (body) => drafts.ask(body),
  };

  const runBooking = (req, res, action, body) =>
    (bookings ? answerWith(req, res, action, body) : json(res, 503, { error: 'As marcações ainda não estão ligadas neste site.' }));

  async function answerWith(req, res, action, body) {
    try { json(res, 200, await action(body, req)); } catch (err) {
      if (!err.status) throw err;
      json(res, err.status, { error: err.message });
    }
  }

  async function api(req, res, pathname) {
    let body;
    try { body = await readJson(req, LIMITS[pathname] ?? BODY_LIMIT); } catch { /* tratado a seguir */ }
    if (!body || typeof body !== 'object') return json(res, 400, { error: 'Pedido inválido.' });
    if (pathname === '/api/entrar') return login(req, res, body);
    if (pathname === '/api/registar') return sendCode(req, res, body, true);
    if (pathname === '/api/recuperar') return sendCode(req, res, body, false);
    // Sem marcações ligadas, a página inicial fica só sem preços: não é um erro.
    if (pathname === '/api/servicos' && !bookings) return json(res, 200, { open: false });
    if (Object.hasOwn(visitor, pathname)) return runBooking(req, res, visitor[pathname], body);
    if (!await tokenOk(body.token)) return json(res, 401, { error: 'Entre outra vez com o código de terapeuta.' });
    if (pathname === '/api/eu') return json(res, 200, { owner: await isOwner(body.token), bookings: !!bookings, drafts: !!drafts });
    if (Object.hasOwn(writing, pathname)) {
      if (!await isOwner(body.token)) return json(res, 403, { error: 'Só o dono deste site pede rascunhos.' });
      if (!drafts) return json(res, 503, { error: 'Falta a chave do Gemini: junte GEMINI_API_KEY no Render.' });
      return answerWith(req, res, writing[pathname], body);
    }
    if (Object.hasOwn(manage, pathname) && !await isOwner(body.token)) return json(res, 403, { error: 'Só o dono deste site vê a agenda e as marcações.' });
    if (Object.hasOwn(manage, pathname)) return runBooking(req, res, manage[pathname], body);
    const answer = await therapist[pathname](body);
    if (answer?.error) return json(res, 400, answer);
    json(res, answer ? 200 : 403, answer ?? { error: 'Esta sessão já não é válida.' });
  }

  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://local');
      if (pathname === '/saude') return json(res, 200, { ok: true, versao: env.RENDER_GIT_COMMIT?.slice(0, 7) });
      if (pathname === '/api/config') return json(res, 200, { needsCode: production || !!accessCode, accounts: !!accounts, bookings: !!bookings });
      if (req.method === 'POST' && (['/api/entrar', '/api/registar', '/api/recuperar', '/api/eu'].includes(pathname) || [therapist, visitor, manage, writing].some((list) => Object.hasOwn(list, pathname)))) {
        return await api(req, res, pathname);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Método não permitido.' });

      const mark = /^\/foto\/([0-9a-f]{32})\.jpg$/.exec(pathname)?.[1];
      if (mark) {
        const photo = await bookings?.photo(mark);
        res.writeHead(photo ? 200 : 404, photo
          ? { ...HEADERS, 'Content-Type': 'image/jpeg', 'Content-Length': photo.length, 'Cache-Control': 'public, max-age=86400' }
          : { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end(req.method === 'HEAD' ? undefined : photo ?? 'Esta foto já não existe.');
      }
      const file = resolveFile(decodeURIComponent(pathname));
      const data = privacy && ['/privacidade', '/privacidade.html'].includes(pathname) ? Buffer.from(await privacy.page())
        : file && TYPES[extname(file)] ? await readFile(file).catch(() => null) : null;
      if (!data) {
        // Quem segue uma ligação errada vê uma página com saída. Um ficheiro em falta recebe só texto.
        const asPage = ['', '.html'].includes(extname(pathname));
        res.writeHead(404, { ...HEADERS, 'Content-Type': `text/${asPage ? 'html' : 'plain'}; charset=utf-8` });
        return res.end(req.method === 'HEAD' ? undefined : asPage ? await readFile(join(ROOT, 'public/404.html')) : 'Ficheiro não encontrado.');
      }
      const vendor = pathname.startsWith('/vendor/');
      res.writeHead(200, {
        ...HEADERS,
        'Content-Type': TYPES[extname(file)],
        'Content-Length': data.length,
        'Cache-Control': vendor ? 'public, max-age=86400' : 'no-cache',
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (err) {
      if (!res.headersSent) json(res, err instanceof URIError ? 400 : 500, { error: 'Erro no servidor.' });
      if (!(err instanceof URIError)) console.error(err);
    }
  });

  const wss = new WebSocketServer({ server, path: '/tempo-real', maxPayload: 128 * 1024 });

  wss.on('connection', (ws) => {
    let room = null;
    let role = null;
    let member = null;
    let joining = false;
    let second = 0;
    let count = 0;
    ws.missed = 0;
    ws.on('pong', () => { ws.missed = 0; });
    ws.on('error', () => ws.terminate());
    const helloTimer = setTimeout(() => ws.close(4400, 'hello'), 10000);

    ws.on('message', async (raw) => {
      const s = Math.floor(Date.now() / 1000);
      if (s !== second) { second = s; count = 0; }
      if (++count > MAX_MESSAGES_PER_SECOND) return ws.close(4429, 'rate');

      let m;
      try { m = JSON.parse(raw); } catch { return; }
      // Resposta imediata, para o navegador perceber depressa quando a rede cai.
      if (m?.t === 'ping') return ws.send('{"t":"pong"}');
      if (room) return rooms.handle(room, role, member, m);
      if (joining || m?.t !== 'hello') return;
      joining = true;
      clearTimeout(helloTimer);

      const status = keys.check(m.id, m.role, m.key);
      if (status !== 'ok') return ws.close(4403, status);
      if (rooms.isEnded(m.id)) return ws.close(4000, 'ended');
      // Sem consentimento explícito ninguém partilha dados da sessão. O terapeuta não o dá: é quem os trata.
      if (m.role !== 'host' && m.consent !== CONSENT) return ws.close(4006, 'consent');

      // Uma sessão marcada pode ter sido cancelada, ou estar à espera de uma hora nova.
      const plan = await bookings?.forSession(m.id).catch((err) => { console.error('Sessão marcada:', err.message); });
      if (plan && m.role !== 'host' && plan.status !== 'confirmada') return ws.close(4005, plan.status === 'pedido' ? 'moved' : 'cancelled');
      const ice = await iceServers();
      if (ws.readyState !== ws.OPEN) return;
      role = m.role;
      const pass = /^[a-z0-9]{16,40}$/.test(m.pass) ? m.pass : randomBytes(12).toString('hex');
      // Cada convite tem a sua autorização: quem entrou no grupo não passa por cliente.
      const kind = role === 'group' ? '-grupo' : '';
      const ticket = keys.sign(`${m.id}:${pass}`, `entrada${kind}`);
      member = {
        // Identifica o cliente perante o terapeuta sem revelar o que lhe permite voltar.
        pid: keys.sign(`${m.id}:${pass}`, `pessoa${kind}`).slice(0, 16),
        hasTicket: role !== 'host' && sameCode(m.ticket ?? '', ticket),
        sid: String(m.sid ?? '').slice(0, 24),
        info: { name: String(m.name ?? '').trim().slice(0, 40), mic: m.mic === true, cam: m.cam === true, blocked: m.blocked === true },
        send: (msg) => {
          if (ws.readyState !== ws.OPEN) return;
          if (msg.t === 'welcome') {
            msg = { ...msg, ice };
            if (role !== 'host') msg.ticket = ticket;
            else {
              msg.guestPath = `/sessao#${m.id}.c.${keys.sign(m.id, 'guest')}`;
              msg.groupPath = `/sessao#${m.id}.g.${keys.sign(m.id, 'group')}`;
            }
          }
          ws.send(JSON.stringify(msg));
        },
        close: (code, reason) => ws.close(code, reason),
      };
      if (plan?.status === 'confirmada') rooms.plan(m.id, plan);
      if (role !== 'host') {
        bookings?.consent({ sessionId: m.id, pid: member.pid, name: member.info.name, version: CONSENT })
          .catch((err) => console.error('Registo do consentimento:', err.message));
      }
      room = rooms.join(m.id, role, member);
    });

    ws.on('close', () => {
      clearTimeout(helloTimer);
      if (room) rooms.leave(room, role, member);
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.missed >= MISSED_BEATS) { ws.terminate(); continue; }
      ws.missed += 1;
      ws.ping();
    }
    for (const [ip, t] of tries) if (Date.now() - t.at > TRY_WINDOW_MS) tries.delete(ip);
    for (const [key, m] of mails) if (Date.now() - m.at > MAIL_WINDOW_MS) mails.delete(key);
    rooms.sweep();
  }, HEARTBEAT_MS);

  // Ao acordar e de dez em dez minutos: emails da véspera e de dois dias depois, e apagar o que passou do prazo.
  const remind = () => {
    bookings?.remind().catch((err) => console.error('Emails de acompanhamento:', err.message));
    bookings?.forget().catch((err) => console.error('Apagar o que passou do prazo:', err.message));
  };
  const reminder = bookings && setInterval(remind, REMIND_MS);
  server.on('listening', remind);

  server.on('close', () => { clearInterval(heartbeat); clearInterval(reminder); });
  return {
    server,
    listen: (port) => new Promise((ok) => server.listen(port, () => ok(server.address().port))),
    close: () => new Promise((ok) => {
      for (const ws of wss.clients) ws.terminate();
      server.close(ok);
      server.closeAllConnections();
    }),
  };
}
