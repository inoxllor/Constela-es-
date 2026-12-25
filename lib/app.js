import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { codeHash, createKeyring, sameCode } from './keys.js';
import { createRooms } from './rooms.js';
import { createIce } from './ice.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.png': 'image/png',
};
const MOUNTS = [
  ['/vendor/three/', join(ROOT, 'node_modules/three/build')],
  ['/vendor/alegreya/', join(ROOT, 'node_modules/@fontsource/alegreya/files')],
  ['/vendor/alegreya-sans/', join(ROOT, 'node_modules/@fontsource/alegreya-sans/files')],
  ['/', join(ROOT, 'public')],
];
const PAGES = { '/': '/index.html', '/sessao': '/sessao.html' };
const HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

const TRY_WINDOW_MS = 15 * 60 * 1000;
const MAX_TRIES = 10;
const MAX_MESSAGES_PER_SECOND = 150;
const HEARTBEAT_MS = 20000;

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

export function createApp(env = process.env, access = {}) {
  const production = env.NODE_ENV === 'production';
  // ACCESS_CODE, quando existe, substitui o código gerado.
  const accessCode = env.ACCESS_CODE?.trim() || '';
  const accessHash = !accessCode && production ? access.codeHash || '' : '';
  const closed = production && !accessCode && !accessHash;
  const codeIsRight = (code) =>
    accessCode ? sameCode(code, accessCode) : !accessHash || sameCode(codeHash(code), accessHash);
  const keys = createKeyring(env.SESSION_SECRET || randomBytes(32).toString('hex'));
  const rooms = createRooms();
  const iceServers = createIce(env);
  const tries = new Map();

  if (closed) console.warn('Código de terapeuta em falta: não é possível abrir sessões.');
  if (production && !env.SESSION_SECRET) console.warn('SESSION_SECRET em falta: os convites perdem-se ao reiniciar.');

  const json = (res, status, body) => {
    res.writeHead(status, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  async function createSession(req, res) {
    if (closed) {
      return json(res, 503, { error: 'Falta definir o código de terapeuta no servidor.' });
    }
    // O alojamento acrescenta o endereço real no fim deste cabeçalho.
    const ip = req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress;
    const seen = tries.get(ip);
    const recent = seen && Date.now() - seen.at < TRY_WINDOW_MS ? seen : { count: 0, at: Date.now() };
    if (recent.count >= MAX_TRIES) {
      return json(res, 429, { error: 'Demasiadas tentativas. Espere 15 minutos e volte a tentar.' });
    }
    let body;
    try { body = await readJson(req); } catch { return json(res, 400, { error: 'Pedido inválido.' }); }
    if (!codeIsRight(String(body?.code ?? '').trim())) {
      tries.set(ip, { count: recent.count + 1, at: recent.at });
      return json(res, 403, { error: 'O código de terapeuta não está certo.' });
    }
    tries.delete(ip);
    const { id, host } = keys.create();
    json(res, 201, { path: `/sessao#${id}.t.${host}` });
  }

  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://local');
      if (pathname === '/saude') return json(res, 200, { ok: true, versao: env.RENDER_GIT_COMMIT?.slice(0, 7) });
      if (pathname === '/api/config') return json(res, 200, { needsCode: production || !!accessCode });
      if (pathname === '/api/sessoes' && req.method === 'POST') return await createSession(req, res);
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Método não permitido.' });

      const file = resolveFile(decodeURIComponent(pathname));
      const data = file && TYPES[extname(file)] ? await readFile(file).catch(() => null) : null;
      if (!data) {
        res.writeHead(404, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Página não encontrada.');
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
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => ws.terminate());
    const helloTimer = setTimeout(() => ws.close(4400, 'hello'), 10000);

    ws.on('message', async (raw) => {
      const s = Math.floor(Date.now() / 1000);
      if (s !== second) { second = s; count = 0; }
      if (++count > MAX_MESSAGES_PER_SECOND) return ws.close(4429, 'rate');

      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (room) return rooms.handle(room, role, member, m);
      if (joining || m?.t !== 'hello') return;
      joining = true;
      clearTimeout(helloTimer);

      const status = keys.check(m.id, m.role, m.key);
      if (status !== 'ok') return ws.close(4403, status);
      if (rooms.isEnded(m.id)) return ws.close(4000, 'ended');

      const ice = await iceServers();
      if (ws.readyState !== ws.OPEN) return;
      role = m.role;
      member = {
        sid: String(m.sid ?? '').slice(0, 24),
        info: { name: String(m.name ?? '').trim().slice(0, 40), mic: m.mic === true, cam: m.cam === true },
        send: (msg) => {
          if (ws.readyState !== ws.OPEN) return;
          if (msg.t === 'welcome') {
            msg = { ...msg, ice };
            if (role === 'host') msg.guestPath = `/sessao#${m.id}.c.${keys.sign(m.id, 'guest')}`;
          }
          ws.send(JSON.stringify(msg));
        },
        close: (code, reason) => ws.close(code, reason),
      };
      room = rooms.join(m.id, role, member);
    });

    ws.on('close', () => {
      clearTimeout(helloTimer);
      if (room) rooms.leave(room, role, member);
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
    for (const [ip, t] of tries) if (Date.now() - t.at > TRY_WINDOW_MS) tries.delete(ip);
    rooms.sweep();
  }, HEARTBEAT_MS);

  server.on('close', () => clearInterval(heartbeat));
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
