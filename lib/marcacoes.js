import { createHash, randomBytes } from 'node:crypto';
import { withTables } from './base-dados.js';
import { cleanEmail } from './contas.js';
import { cleanBusiness, cleanPhoto, freeSlots, line, missing, money, openings, publicView, when, withDefaults } from './agenda.js';
import { KEEP_MS } from '../public/js/shared.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
// O servidor gratuito adormece: as janelas são largas para não falhar um aviso.
const PREPARE_FROM = 30 * HOUR;
const PREPARE_UNTIL = 2 * HOUR;
const FOLLOW_FROM = 48 * HOUR;
const FOLLOW_UNTIL = 7 * 24 * HOUR;
const ENTER_BEFORE = 12 * HOUR;
const ENTER_AFTER = 2 * HOUR;
const DAY = 24 * HOUR;
// O calendário pede no máximo um ano, com as semanas das pontas.
const CALENDAR_DAYS = 380;
const LIVE = ['pedido', 'confirmada'];

const fail = (status, message) => Object.assign(new Error(message), { status });

/**
 * Marcações de sessões: o cliente pede uma hora, o terapeuta confirma.
 * @param links dá os endereços da sessão e da marcação; as chaves ficam no servidor
 */
export function createBookings({ store, mail, links, now = Date.now }) {
  const business = async () => withDefaults(await store.business());

  const photoPath = (mark) => (mark ? `/foto/${mark}.jpg` : null);

  /** Um email que falha nunca desfaz a marcação: avisa-se quem está a usar o site. */
  async function tell(to, subject, ...body) {
    try {
      // Quem responde a um email escreve ao terapeuta, e não ao endereço que envia.
      const { contact } = await business();
      await mail({ to, subject, ...(contact && contact !== to && { replyTo: contact }), text: ['Olá,', ...body].filter(Boolean).join('\n\n') });
      return true;
    } catch (err) {
      console.error('Email de marcação:', err.message);
      return false;
    }
  }
  const summary = (b) => `${b.service.name}, ${b.service.minutes} minutos\n${when(b.start)} (hora de Lisboa)\n${money(b.service.cents)}`;

  async function slotsFor(serviceId, own = null) {
    const b = await business();
    const service = b.open && b.services.find((s) => s.id === serviceId);
    if (!service) throw fail(404, 'Este tipo de sessão já não está disponível.');
    return { b, service, days: freeSlots(b, service, (await store.busy(now())).filter(([x, y]) => !own || x !== own.start || y !== own.end), now()) };
  }

  const forTherapist = (b) => ({ ...b, session: b.sessionId ? links.session(b.sessionId) : null });
  const isOpen = (b) => LIVE.includes(b.status) && b.start > now();
  const forClient = (b) => ({
    status: b.status, start: b.start, service: b.service, canCancel: isOpen(b),
    // A ligação só aparece no dia, quando faz falta.
    session: b.status === 'confirmada' && b.sessionId && b.start - now() < ENTER_BEFORE && b.end + ENTER_AFTER > now() ? links.session(b.sessionId).guestUrl : null,
  });

  return {
    async publicInfo() {
      const [b, mark] = await Promise.all([business(), store.photoMark()]);
      return publicView(b, photoPath(mark));
    },
    /** A foto do terapeuta, se for ainda a que tem esta marca. */
    photo(mark) { return store.photo(mark); },
    async slots(serviceId) { return { days: (await slotsFor(serviceId)).days }; },

    async request(raw) {
      const { b, service, days } = await slotsFor(raw.service);
      const start = Number(raw.start);
      const name = line(raw.name, 80);
      const email = cleanEmail(raw.email);
      if (!name) throw fail(400, 'Escreva o seu nome.');
      if (!email) throw fail(400, 'Confirme o email: parece incompleto.');
      if (raw.consent !== true) throw fail(400, 'Para marcar, é preciso ter 18 anos ou mais e aceitar as condições e a política de privacidade.');
      if (!days.some((d) => d.slots.includes(start))) throw fail(409, 'Essa hora acabou de ficar ocupada. Escolha outra.');
      const booking = await store.add({
        id: randomBytes(12).toString('hex'), status: 'pedido', paid: false, sessionId: null,
        service: { id: service.id, name: service.name, minutes: service.minutes, cents: service.cents },
        start, end: start + (service.minutes + b.gap) * MINUTE, name, email, phone: line(raw.phone, 30), note: line(raw.note, 300), created: now(),
      });
      if (!booking) throw fail(409, 'Essa hora acabou de ficar ocupada. Escolha outra.');
      const [mailed] = await Promise.all([
        tell(email, 'Recebemos o seu pedido de marcação', summary(booking),
          b.received,
          `Para ver ou cancelar: ${links.booking(booking.id)}`, 'Se não fez este pedido, ignore esta mensagem ou cancele-o nessa ligação.'),
        tell(b.contact, 'Novo pedido de marcação', summary(booking), `Veja quem pediu e responda na sua agenda: ${links.agenda()}`),
      ]);
      return { mailed, manage: links.booking(booking.id) };
    },

    async view(id) {
      const b = await store.find(id);
      if (!b) throw fail(404, 'Esta marcação já não existe.');
      return forClient(b);
    },
    /** O que a sessão precisa de saber da marcação que lhe deu origem. */
    async forSession(sessionId) {
      const b = await store.bySession(sessionId);
      return b && { status: b.status, start: b.start, minutes: b.service.minutes };
    },
    async slotsToMove(id) {
      const b = await store.find(id);
      if (!b || !isOpen(b)) throw fail(409, 'Esta marcação já não pode mudar de hora.');
      const { days } = await slotsFor(b.service.id, b);
      return { days: days.map((d) => ({ ...d, slots: d.slots.filter((s) => s !== b.start) })).filter((d) => d.slots.length) };
    },
    /** Uma hora nova volta a precisar da confirmação do terapeuta. A anterior fica livre. */
    async moveByClient(id, start) {
      const found = await store.find(id);
      if (!found || !isOpen(found)) throw fail(409, 'Esta marcação já não pode mudar de hora.');
      const { b: settings, days } = await slotsFor(found.service.id, found);
      const taken = 'Essa hora acabou de ficar ocupada. Escolha outra.';
      if (start === found.start || !days.some((d) => d.slots.includes(start))) throw fail(409, taken);
      const b = await store.move(id, LIVE, start, start + (found.service.minutes + settings.gap) * MINUTE);
      if (!b) throw fail(409, taken);
      await Promise.all([
        tell(b.email, 'Pediu outra hora', summary(b), `Antes: ${when(found.start)}.`, 'Ainda não está confirmada. Recebe outro email quando o terapeuta confirmar.', `Para ver ou cancelar: ${links.booking(b.id)}`),
        tell(settings.contact, 'Um cliente pediu outra hora', summary(b), `Antes: ${when(found.start)}.`, `Responda na sua agenda: ${links.agenda()}`),
      ]);
      return forClient(b);
    },
    async cancelByClient(id) {
      const found = await store.find(id);
      if (!found || !forClient(found).canCancel) throw fail(409, 'Esta marcação já não pode ser cancelada aqui.');
      const b = await store.change(id, LIVE, { status: 'cancelada' });
      if (!b) throw fail(409, 'Esta marcação já não pode ser cancelada aqui.');
      const { contact } = await business();
      await Promise.all([
        tell(b.email, 'Marcação cancelada', summary(b), 'A marcação foi cancelada a seu pedido.'),
        tell(contact, 'O cliente cancelou uma marcação', summary(b), `Agenda: ${links.agenda()}`),
      ]);
      return forClient(b);
    },

    /**
     * Envia o que estiver na altura: a preparação na véspera e o acompanhamento dois dias depois.
     * Cada marcação recebe um email de cada, no máximo. Se o envio falhar, tenta-se na volta seguinte.
     */
    async remind() {
      const { prepare, follow, contact } = await business();
      const t = now();
      const jobs = [
        ['prepared', prepare, { from: t + PREPARE_UNTIL, to: t + PREPARE_FROM }, (b) => ['A sua sessão está quase', summary(b), prepare,
          `À hora marcada, abra esta ligação. É só sua, não a partilhe:\n${links.session(b.sessionId).guestUrl}`, `Para ver ou cancelar: ${links.booking(b.id)}`]],
        ['followed', follow, { from: t - FOLLOW_UNTIL, to: t - FOLLOW_FROM }, () => ['Depois da sua sessão', follow, contact && `Contacto: ${contact}`]],
      ];
      let sent = 0;
      for (const [flag, body, window, write] of jobs) {
        if (!body) continue;
        for (const b of await store.due(flag, window.from, window.to)) {
          // Marca antes de enviar, para nunca seguirem dois.
          if (!await store.mark(b.id, flag, true)) continue;
          if (await tell(b.email, ...write(b))) sent += 1;
          else await store.mark(b.id, flag, false);
        }
      }
      return sent;
    },

    /** Regista quem deu consentimento para uma sessão, e quando. É a prova que a lei pede. */
    consent({ sessionId, pid, name, version }) { return store.consent({ sessionId, pid, name: line(name, 80), version, at: now() }); },
    /** Apaga as marcações e os consentimentos com mais de 12 meses. */
    forget() { return store.forget(now() - KEEP_MS); },

    // ---------- Terapeuta ----------

    async settings() {
      const [b, mark] = await Promise.all([business(), store.photoMark()]);
      return { business: b, missing: missing(b), photo: photoPath(mark) };
    },
    /** Troca a foto, ou retira-a quando vem vazia. */
    async savePhoto(raw) {
      if (!raw) {
        await store.setPhoto(null, null);
        return { photo: null };
      }
      const bytes = cleanPhoto(raw);
      if (!bytes) throw fail(400, 'Não foi possível usar esta imagem. Escolha outra foto.');
      // O endereço muda com a foto, para nenhum navegador mostrar a antiga.
      const mark = createHash('sha256').update(bytes).digest('hex').slice(0, 32);
      await store.setPhoto(mark, bytes);
      return { photo: photoPath(mark) };
    },
    async save(raw) {
      const b = cleanBusiness(raw);
      const lacks = missing(b);
      // Pode ficar em branco, mas um engano não se apaga em silêncio.
      if (!b.nif && String(raw.nif ?? '').trim()) throw fail(400, 'O NIF tem 9 algarismos. Corrija-o ou deixe-o em branco.');
      if (b.open && lacks.length) throw fail(400, `Para abrir as marcações, falta: ${lacks.join('; ')}.`);
      await store.setBusiness(b);
      return { business: b, missing: lacks };
    },
    /** Quantos pedidos esperam resposta. Os que já passaram não contam. */
    async waiting() { return { waiting: (await store.list()).filter((b) => b.status === 'pedido' && b.end > now()).length }; },
    async list() {
      const [list, consents] = await Promise.all([store.list(), store.consents()]);
      return { bookings: list.map(forTherapist), consents };
    },
    /** As vagas de uma semana, um mês ou um ano, para o calendário. */
    async calendar(from, to) {
      const [a, z] = [from, to].map((d) => (/^20\d{2}-\d{2}-\d{2}$/.test(d) ? Date.parse(`${d}T00:00:00Z`) : NaN));
      if (!(a <= z && z - a <= CALENDAR_DAYS * DAY)) throw fail(400, 'Pedido inválido.');
      const [b, busy] = await Promise.all([business(), store.busy(now())]);
      return openings(b, busy, now(), from, to);
    },
    async act(id, action) {
      if (action === 'apagar') {
        const b = await store.find(id);
        if (b && LIVE.includes(b.status) && b.start > now()) throw fail(409, 'Cancele primeiro, para o cliente ser avisado.');
        await store.remove(id);
        return { mailed: true };
      }
      if (action === 'paga' || action === 'naopaga') {
        const b = await store.change(id, ['confirmada'], { paid: action === 'paga' });
        if (!b) throw fail(409, 'Só se marca o pagamento de uma sessão confirmada.');
        return { booking: forTherapist(b), mailed: true };
      }
      if (action === 'confirmar') {
        const found = await store.find(id);
        // Depois de mudar a hora, a ligação que o cliente já tem continua a servir.
        const sessionId = found?.sessionId && links.lasts(found.sessionId, found.end + DAY) ? found.sessionId : found && links.newSession(found.start);
        const b = found && await store.change(id, ['pedido'], { status: 'confirmada', sessionId });
        if (!b) throw fail(409, 'Este pedido já foi tratado.');
        const { payment, policy, confirmed } = await business();
        const mailed = await tell(b.email, 'A sua sessão está confirmada', summary(b), confirmed, payment && `Pagamento:\n${payment}`,
          `À hora marcada, abra esta ligação. É só sua, não a partilhe:\n${links.session(b.sessionId).guestUrl}`,
          `Para ver ou cancelar: ${links.booking(b.id)}`, policy && `Cancelamento:\n${policy}`);
        return { booking: forTherapist(b), mailed };
      }
      if (action === 'recusar' || action === 'cancelar') {
        const b = await store.change(id, action === 'recusar' ? ['pedido'] : ['confirmada'], { status: action === 'recusar' ? 'recusada' : 'cancelada' });
        if (!b) throw fail(409, 'Esta marcação já foi tratada.');
        const mailed = await tell(b.email, action === 'recusar' ? 'O seu pedido de marcação' : 'A sua sessão foi cancelada', summary(b),
          action === 'recusar' ? `Não é possível fazer a sessão a esta hora. Pode escolher outra no site.${b.paid ? ' Se já pagou, responda para combinar a devolução ou a hora nova.' : ''}` : 'O terapeuta cancelou esta sessão. Se já pagou, responda para combinar a devolução.',
          `Marcar outra hora: ${links.site()}`);
        return { booking: forTherapist(b), mailed };
      }
      throw fail(400, 'Pedido inválido.');
    },
  };
}

/** Só em memória, para desenvolvimento e testes. */
export function memoryBookings() {
  let settings = null;
  let photo = null;
  let privacy = null;
  const list = new Map();
  const consents = new Map();
  const copy = (b) => (b ? structuredClone(b) : null);
  return {
    async business() { return copy(settings); },
    async setBusiness(b) { settings = copy(b); },
    /** O texto da página de privacidade escrito pelo terapeuta, ou null se vale o de origem. */
    async privacy() { return copy(privacy); },
    async setPrivacy(page) { privacy = copy(page); },
    async photoMark() { return photo?.mark ?? null; },
    async photo(mark) { return photo?.mark === mark ? photo.bytes : null; },
    async setPhoto(mark, bytes) { photo = mark && { mark, bytes }; },
    async busy(from) { return [...list.values()].filter((b) => LIVE.includes(b.status) && b.end > from).map((b) => [b.start, b.end]); },
    async add(b) {
      if ([...list.values()].some((o) => LIVE.includes(o.status) && b.start < o.end && b.end > o.start)) return null;
      list.set(b.id, copy(b));
      return copy(b);
    },
    async find(id) { return copy(list.get(id)); },
    async bySession(sessionId) { return copy([...list.values()].find((b) => b.sessionId === sessionId)); },
    async move(id, statuses, start, end) {
      const b = list.get(id);
      if (!b || !statuses.includes(b.status) || [...list.values()].some((o) => o !== b && LIVE.includes(o.status) && start < o.end && end > o.start)) return null;
      return copy(Object.assign(b, { start, end, status: 'pedido', prepared: false }));
    },
    async list() { return [...list.values()].map(copy); },
    async change(id, statuses, patch) {
      const b = list.get(id);
      if (!b || !statuses.includes(b.status)) return null;
      return copy(Object.assign(b, patch));
    },
    async remove(id) { list.delete(id); },
    async consent({ at, ...c }) {
      const key = `${c.sessionId}:${c.pid}:${c.version}`;
      consents.set(key, { ...c, first: consents.get(key)?.first ?? at, last: at });
    },
    async consents() { return [...consents.values()].map(({ name, version, first }) => ({ name, version, at: first })).sort((a, b) => b.at - a.at); },
    async forget(before) {
      for (const [id, b] of list) if (b.end < before) list.delete(id);
      for (const [key, c] of consents) if (c.last < before) consents.delete(key);
    },
    async due(flag, from, to) { return [...list.values()].filter((b) => b.status === 'confirmada' && !b[flag] && b.start >= from && b.start <= to).map(copy); },
    async mark(id, flag, on) {
      const b = list.get(id);
      if (!b || !!b[flag] === on || (on && b.status !== 'confirmada')) return false;
      b[flag] = on;
      return true;
    },
  };
}

const TABLES = `
  create table if not exists negocio (id integer primary key check (id = 1), dados jsonb not null);
  -- À parte, para a foto não ser lida em cada visita. O disco do alojamento não é permanente.
  create table if not exists foto_terapeuta (id integer primary key check (id = 1), marca text not null, dados bytea not null);
  create table if not exists texto_privacidade (id integer primary key check (id = 1), texto text not null, alterado_em timestamptz not null);
  create table if not exists marcacoes (
    id text primary key,
    status text not null,
    paid boolean not null default false,
    session_id text,
    service jsonb not null,
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    name text not null,
    email text not null,
    phone text not null default '',
    note text not null default '',
    created_at timestamptz not null default now(),
    -- A base garante que duas pessoas não ficam com a mesma hora.
    constraint marcacoes_sem_sobreposicao exclude using gist (tstzrange(starts_at, ends_at) with &&) where (status in ('pedido', 'confirmada'))
  );
  alter table marcacoes add column if not exists prepared_at timestamptz;
  alter table marcacoes add column if not exists followed_at timestamptz;
  create index if not exists marcacoes_sessao on marcacoes (session_id);
  -- Só a prova do consentimento: nada do que se passa na sessão.
  create table if not exists consentimentos (
    session_id text not null,
    pessoa text not null,
    versao text not null,
    name text not null,
    first_at timestamptz not null,
    last_at timestamptz not null,
    primary key (session_id, pessoa, versao)
  )`;
const FLAGS = { prepared: 'prepared_at', followed: 'followed_at' };

export function postgresBookings(pool) {
  const run = withTables(pool, TABLES);
  const read = (r) => (r ? {
    id: r.id, status: r.status, paid: r.paid, sessionId: r.session_id, service: r.service, start: r.starts_at.getTime(), end: r.ends_at.getTime(),
    name: r.name, email: r.email, phone: r.phone, note: r.note, created: r.created_at.getTime(),
  } : null);
  return {
    async business() { return (await run('select dados from negocio where id = 1'))[0]?.dados ?? null; },
    async setBusiness(b) { await run('insert into negocio (id, dados) values (1, $1) on conflict (id) do update set dados = excluded.dados', [JSON.stringify(b)]); },
    async privacy() {
      const [r] = await run('select texto, alterado_em from texto_privacidade where id = 1');
      return r ? { text: r.texto, at: r.alterado_em.getTime() } : null;
    },
    async setPrivacy(page) {
      if (!page) await run('delete from texto_privacidade');
      else await run('insert into texto_privacidade (id, texto, alterado_em) values (1, $1, $2) on conflict (id) do update set texto = excluded.texto, alterado_em = excluded.alterado_em', [page.text, new Date(page.at)]);
    },
    async photoMark() { return (await run('select marca from foto_terapeuta where id = 1'))[0]?.marca ?? null; },
    async photo(mark) { return (await run('select dados from foto_terapeuta where marca = $1', [mark]))[0]?.dados ?? null; },
    async setPhoto(mark, bytes) {
      if (!mark) await run('delete from foto_terapeuta');
      else await run('insert into foto_terapeuta (id, marca, dados) values (1, $1, $2) on conflict (id) do update set marca = excluded.marca, dados = excluded.dados', [mark, bytes]);
    },
    async busy(from) {
      return (await run('select starts_at, ends_at from marcacoes where status = any($1) and ends_at > $2', [LIVE, new Date(from)]))
        .map((r) => [r.starts_at.getTime(), r.ends_at.getTime()]);
    },
    async add(b) {
      try {
        const [r] = await run(`insert into marcacoes (id, status, service, starts_at, ends_at, name, email, phone, note)
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning *`,
        [b.id, b.status, JSON.stringify(b.service), new Date(b.start), new Date(b.end), b.name, b.email, b.phone, b.note]);
        return read(r);
      } catch (err) {
        if (err.code === '23P01') return null;
        throw err;
      }
    },
    async find(id) { return read((await run('select * from marcacoes where id = $1', [id]))[0]); },
    async bySession(sessionId) { return read((await run('select * from marcacoes where session_id = $1', [String(sessionId)]))[0]); },
    async move(id, statuses, start, end) {
      try {
        return read((await run(`update marcacoes set starts_at = $3, ends_at = $4, status = 'pedido', prepared_at = null
          where id = $1 and status = any($2) returning *`, [id, statuses, new Date(start), new Date(end)]))[0]);
      } catch (err) {
        if (err.code === '23P01') return null;
        throw err;
      }
    },
    async list() { return (await run('select * from marcacoes order by starts_at desc limit 5000')).map(read); },
    async change(id, statuses, patch) {
      const [r] = await run(`update marcacoes set status = coalesce($3, status), paid = coalesce($4, paid), session_id = coalesce($5, session_id)
        where id = $1 and status = any($2) returning *`, [id, statuses, patch.status ?? null, patch.paid ?? null, patch.sessionId ?? null]);
      return read(r);
    },
    async remove(id) { await run('delete from marcacoes where id = $1', [id]); },
    async consent({ sessionId, pid, name, version, at }) {
      await run(`insert into consentimentos (session_id, pessoa, versao, name, first_at, last_at) values ($1, $2, $3, $4, $5, $5)
        on conflict (session_id, pessoa, versao) do update set last_at = excluded.last_at`, [sessionId, pid, version, name, new Date(at)]);
    },
    async consents() {
      return (await run('select name, versao, first_at from consentimentos order by first_at desc limit 500'))
        .map((r) => ({ name: r.name, version: r.versao, at: r.first_at.getTime() }));
    },
    async forget(before) {
      await run('delete from marcacoes where ends_at < $1', [new Date(before)]);
      await run('delete from consentimentos where last_at < $1', [new Date(before)]);
    },
    async due(flag, from, to) {
      return (await run(`select * from marcacoes where status = 'confirmada' and ${FLAGS[flag]} is null and starts_at between $1 and $2 order by starts_at limit 50`,
        [new Date(from), new Date(to)])).map(read);
    },
    async mark(id, flag, on) {
      const c = FLAGS[flag];
      const rows = on ? await run(`update marcacoes set ${c} = now() where id = $1 and ${c} is null and status = 'confirmada' returning id`, [id])
        : await run(`update marcacoes set ${c} = null where id = $1 and ${c} is not null returning id`, [id]);
      return rows.length > 0;
    },
  };
}
