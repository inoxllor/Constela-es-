import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanBusiness, EMPTY, freeSlots, instant, missing, openings, withDefaults } from '../../lib/agenda.js';
import { holidays } from '../../public/js/feriados.js';
import { days, place, range } from '../../public/js/agenda-calendario.js';
import { createApp } from '../../lib/app.js';
import { openDatabase } from '../../lib/base-dados.js';
import { createBookings, memoryBookings, postgresBookings } from '../../lib/marcacoes.js';

const HOUR = 60 * 60 * 1000;
const BUSINESS = {
  open: true, name: 'Terapeuta de Teste', contact: 'terapeuta@exemplo.pt', legalName: 'Teste, Lda.', nif: '123456789', address: 'Lisboa',
  payment: 'MB WAY 900 000 000', policy: 'Até 24 horas antes, sem custo.',
  services: [{ id: 'ind', name: 'Sessão individual', minutes: 60, cents: 6000 }],
  hours: { 1: [['10:00', '13:00']], 2: [['10:00', '13:00']], 3: [['10:00', '13:00']], 4: [['10:00', '13:00']], 5: [['10:00', '13:00']] }, gap: 30, notice: 24,
};
const iso = (ms) => new Date(ms).toISOString();

test('horas em Lisboa, também quando muda a hora', () => {
  assert.equal(iso(instant('2027-01-15', 600)), '2027-01-15T10:00:00.000Z');
  assert.equal(iso(instant('2027-07-15', 600)), '2027-07-15T09:00:00.000Z');
  assert.equal(iso(instant('2027-03-28', 600)), '2027-03-28T09:00:00.000Z');
  assert.equal(iso(instant('2027-10-31', 600)), '2027-10-31T10:00:00.000Z');
});

test('horas livres respeitam horário, antecedência, folgas e o que está ocupado', () => {
  const b = cleanBusiness({ ...BUSINESS, closed: ['2027-01-13'] });
  const now = Date.parse('2027-01-11T10:30:00Z'); // segunda
  const day = (busy, date) => freeSlots(b, b.services[0], busy, now).find((d) => d.date === date)?.slots.map((s) => iso(s).slice(11, 16));
  assert.equal(day([], '2027-01-11'), undefined);
  assert.deepEqual(day([], '2027-01-12'), ['10:30', '11:00', '11:30', '12:00'], 'pelo menos 24 horas antes');
  assert.equal(day([], '2027-01-13'), undefined, 'dia fechado');
  assert.deepEqual(day([], '2027-01-14'), ['10:00', '10:30', '11:00', '11:30', '12:00']);
  const start = Date.parse('2027-01-14T10:00:00Z');
  assert.deepEqual(day([[start, start + 1.5 * HOUR]], '2027-01-14'), ['11:30', '12:00'], 'conta o intervalo');
  assert.equal(day([], '2027-01-16'), undefined, 'sábado');
  const late = cleanBusiness({ ...BUSINESS, hours: { 6: [['22:00', '24:00']] } });
  assert.deepEqual(freeSlots(late, late.services[0], [], now)[0].slots.map((s) => iso(s).slice(11, 16)), ['22:00', '22:30', '23:00'], 'até à meia-noite');
});

test('nos feriados não há horas, a não ser que o terapeuta os abra', () => {
  assert.deepEqual(holidays(2027).filter(([, n]) => /Santa|Páscoa|Corpo/.test(n)).map(([d]) => d), ['2027-03-26', '2027-03-28', '2027-05-27']);
  assert.equal(holidays(2026).length, 13);
  const now = Date.parse('2026-12-30T08:00:00Z');
  const dates = (extra) => { const b = cleanBusiness({ ...BUSINESS, ...extra }); return freeSlots(b, b.services[0], [], now).map((d) => d.date); };
  assert.ok(!dates({}).includes('2027-01-01') && dates({}).includes('2026-12-31'));
  assert.ok(dates({ holidaysOpen: ['2027-01-01', 'x'] }).includes('2027-01-01'));
  assert.ok(!dates({ holidaysOpen: ['2027-01-01'], closed: ['2027-01-01'] }).includes('2027-01-01'), 'um dia fechado à mão fica fechado');
  assert.deepEqual(withDefaults({ closed: [] }).holidaysOpen, [], 'definições antigas também servem');
});

test('o calendário mostra as sessões que ainda cabem, sem se sobreporem', () => {
  const b = cleanBusiness({ ...BUSINESS, closed: ['2027-01-13'] });
  const now = Date.parse('2027-01-04T08:00:00Z');
  const taken = instant('2027-01-12', 630);
  const { slots, off, until } = openings(b, [[taken, taken + 1.5 * HOUR]], now, '2027-01-11', '2027-01-17');
  const of = (date) => slots.map(place).filter((s) => s.date === date).map((s) => s.minute);
  assert.deepEqual(of('2027-01-11'), [600, 690], 'uma hora e meia hora de intervalo');
  assert.deepEqual(of('2027-01-12'), [720], 'depois da sessão marcada');
  assert.deepEqual(off, { '2027-01-13': 'fechado', '2027-01-16': 'sem horário', '2027-01-17': 'sem horário' });
  assert.equal(until, '2027-05-04');
  assert.deepEqual(openings(b, [], now, '2026-12-28', '2027-01-03').slots, [], 'no passado não há vagas');
  assert.ok(openings(b, [], now, '2028-06-05', '2028-06-05').slots.length, 'nem o limite dos clientes conta');
  assert.equal(place(openings(b, [], now, '2027-07-01', '2027-07-01').slots[0]).minute, 600, 'também na hora de verão');
  assert.deepEqual(openings(cleanBusiness({}), [], now, '2027-01-11', '2027-01-11').slots, [], 'sem definições');
});

test('a semana começa na segunda, e o mês e o ano estão inteiros', () => {
  assert.deepEqual(range('week', '2026-01-01'), ['2025-12-29', '2026-01-04']);
  assert.deepEqual(range('week', '2027-03-28'), ['2027-03-22', '2027-03-28']);
  assert.deepEqual(range('month', '2028-02-10'), ['2028-02-01', '2028-02-29']);
  assert.equal(days(range('year', '2028-02-10')).length, 366);
});

test('o que o terapeuta escreve é validado', () => {
  const b = cleanBusiness({ ...BUSINESS, nif: 'abc', contact: 'x', hours: { 1: [['13:00', '10:00'], ['9:00', '10:00']], 9: [['10:00', '11:00']] }, extra: 1 });
  assert.deepEqual([b.nif, b.contact, b.hours, b.extra], ['', '', {}, undefined]);
  assert.equal(missing(b).length, 2);
  assert.deepEqual(missing(cleanBusiness(BUSINESS)), []);
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(80 * 1024, 7)]);
const dataUrl = (bytes, type = 'jpeg') => `data:image/${type};base64,${bytes.toString('base64')}`;

async function serve(t, store) {
  const sent = [];
  const state = {};
  const mail = async (m) => { if (state.broken) throw new Error('sem email'); sent.push(m); };
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' }, {}, { booking: { store, mail, site: 'https://exemplo.pt' } });
  const port = await app.listen(0);
  t.after(() => app.close());
  let ip = 0;
  const post = async (path, body = {}, from = `10.0.0.${++ip}`) => {
    const res = await fetch(`http://localhost:${port}${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': from } });
    return { status: res.status, ...await res.json() };
  };
  const { token } = await post('/api/entrar', { code: 'raizes' });
  return { post, sent, state, token, site: `http://localhost:${port}` };
}

test('os textos dos emails da marcação são do terapeuta, e as respostas vão ter com ele', async (t) => {
  const { post, sent, token } = await serve(t, memoryBookings());
  const book = async (business, day) => {
    await post('/api/negocio', { token, business: { ...BUSINESS, ...business } });
    const { days } = await post('/api/vagas', { service: 'ind' });
    await post('/api/marcar', { service: 'ind', start: days[day].slots[0], name: 'Ana', email: `ana${day}@exemplo.pt`, consent: true });
    return sent.find((m) => m.to === `ana${day}@exemplo.pt`);
  };
  assert.match((await book({ received: '' }, 0)).text, /Ainda não está confirmada/, 'sem texto volta o de origem');
  const first = await book({ received: 'Obrigado. Respondo até amanhã.', confirmed: 'Até breve.' }, 1);
  assert.match(first.text, /Obrigado\. Respondo até amanhã\.[\s\S]*marcacao#/);
  assert.equal(first.replyTo, 'terapeuta@exemplo.pt');
  assert.equal(sent.find((m) => m.subject === 'Novo pedido de marcação').replyTo, undefined);
  const { bookings } = await post('/api/agenda', { token });
  await post('/api/agenda/acao', { token, id: bookings.find((b) => b.email === 'ana1@exemplo.pt').id, action: 'confirmar' });
  assert.match(sent.at(-1).text, /Até breve\.[\s\S]*Pagamento/);
});

test('um endereço errado mostra uma página com saída', async (t) => {
  const { site } = await serve(t, memoryBookings());
  const lost = await fetch(`${site}/nao-existe`);
  assert.deepEqual([lost.status, /text\/html/.test(lost.headers.get('content-type')), /Ir para o início/.test(await lost.text())], [404, true, true]);
  assert.match((await fetch(`${site}/js/nao.js`)).headers.get('content-type'), /text\/plain/);
  assert.equal((await fetch(`${site}/img/partilha-sessoes.jpg`)).headers.get('content-type'), 'image/jpeg');
});

const flow = async (t, store) => {
  const { post, sent, state, token } = await serve(t, store);
  assert.deepEqual(await post('/api/servicos'), { status: 200, open: false });
  assert.equal((await post('/api/negocio', { business: BUSINESS })).status, 401, 'só o terapeuta altera');
  assert.match((await post('/api/negocio', { token, business: { ...BUSINESS, legalName: '' } })).error, /nome de quem presta/);
  assert.match((await post('/api/negocio', { token, business: { ...BUSINESS, nif: '12345' } })).error, /9 algarismos/);
  assert.equal((await post('/api/negocio', { token, business: { ...BUSINESS, nif: '' } })).status, 200, 'o NIF pode ficar em branco');
  assert.equal((await post('/api/servicos')).nif, '');
  assert.equal((await post('/api/negocio', { token, business: BUSINESS })).status, 200);
  const info = await post('/api/servicos');
  assert.equal(info.services[0].cents, 6000);
  assert.equal(info.payment, undefined, 'o pagamento só segue no email');

  const { days } = await post('/api/vagas', { service: 'ind' });
  const [start, second] = [days[0].slots[0], days[1].slots[0]];
  const ask = { service: 'ind', start, name: 'Ana\nSilva', email: 'ana@exemplo.pt', note: 'Olá', consent: true };
  assert.equal((await post('/api/marcar', { ...ask, consent: false })).status, 400);
  assert.equal((await post('/api/marcar', { ...ask, start: start + 60000 })).status, 409, 'só horas da agenda');
  // Dois pedidos ao mesmo tempo para a mesma hora
  const both = await Promise.all([post('/api/marcar', ask), post('/api/marcar', { ...ask, email: 'rui@exemplo.pt' })]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal(sent.length, 2);
  assert.ok(sent.every((m) => !/Ana|Silva|MB WAY/.test(m.text)), 'o nome não segue por email');
  assert.ok(!(await post('/api/vagas', { service: 'ind' })).days.some((d) => d.slots.includes(start)));

  assert.equal((await post('/api/agenda')).status, 401);
  assert.equal((await post('/api/agenda/avisos')).status, 401);
  assert.equal((await post('/api/agenda/avisos', { token })).waiting, 1);
  const span = { from: '2027-01-01', to: '2027-12-31' };
  assert.equal((await post('/api/agenda/vagas', span)).status, 401);
  assert.equal((await post('/api/agenda/vagas', { token, ...span })).status, 200);
  for (const bad of [{}, { from: '2027-02-01', to: '2027-01-01' }, { from: '2027-01-01', to: '2029-01-01' }, { from: 'x', to: 'y' }]) assert.equal((await post('/api/agenda/vagas', { token, ...bad })).status, 400);
  let { bookings: [b] } = await post('/api/agenda', { token });
  assert.deepEqual([b.name, b.status, b.session], ['Ana Silva', 'pedido', null]);
  const act = (id, action) => post('/api/agenda/acao', { token, id, action });
  assert.equal((await act(b.id, 'apagar')).status, 409);
  const ok = await act(b.id, 'confirmar');
  assert.equal(ok.booking.status, 'confirmada');
  assert.equal((await post('/api/agenda/avisos', { token })).waiting, 0);
  const mail = sent.at(-1).text;
  assert.match(mail, /MB WAY 900 000 000/);
  assert.ok(mail.includes(ok.booking.session.guestUrl));
  assert.ok(!mail.includes(ok.booking.session.hostKey), 'a chave do terapeuta não sai');
  assert.ok(parseInt(b.id && ok.booking.session.id.split('-')[1], 36) * 1000 > start + 29 * 24 * HOUR, 'o convite dura até depois da sessão');
  assert.equal((await act(b.id, 'confirmar')).status, 409);
  assert.equal((await act(b.id, 'paga')).booking.paid, true);

  // O cliente vê e cancela com a sua ligação
  const [id, key] = both.find((r) => r.manage).manage.split('#')[1].split('.');
  assert.equal((await post('/api/marcacao', { id, key: 'falsa' })).status, 404);
  const seen = await post('/api/marcacao', { id, key });
  assert.deepEqual([seen.status, seen.canCancel, seen.name, seen.email], [200, true, undefined, undefined].map((v, i) => (i === 0 ? 'confirmada' : v)));
  assert.equal((await post('/api/marcacao', { id, key, cancel: true })).canCancel, false);
  assert.equal((await post('/api/marcacao', { id, key, cancel: true })).status, 409);
  assert.ok((await post('/api/vagas', { service: 'ind' })).days.some((d) => d.slots.includes(start)), 'a hora volta a ficar livre');

  // Sem email, a marcação fica feita e avisa-se
  state.broken = true;
  assert.equal((await post('/api/marcar', { ...ask, start: second, email: 'eva@exemplo.pt' })).mailed, false);
  b = (await post('/api/agenda', { token })).bookings.find((x) => x.email === 'eva@exemplo.pt');
  assert.equal((await act(b.id, 'recusar')).mailed, false);
  assert.equal((await act(b.id, 'apagar')).status, 200);
  assert.equal((await post('/api/agenda', { token })).bookings.length, 1);
};

const reminders = async (store) => {
  let t = Date.parse('2027-01-11T10:00:00Z');
  const sent = [];
  let broken = false;
  const links = { site: () => 's', agenda: () => 'a', booking: (id) => `marcacao-${id}`, newSession: () => 'sessao1', session: (id) => ({ guestUrl: `convite-${id}` }) };
  const bookings = createBookings({ store, links, now: () => t, mail: async (m) => { if (broken) throw new Error('sem email'); sent.push(m); } });
  await bookings.save(BUSINESS);
  const { days } = await bookings.slots('ind');
  const start = days.at(3).slots[0];
  const email = 'lena@exemplo.pt';
  await bookings.request({ service: 'ind', start, name: 'Lena', email, consent: true });
  const { id } = (await bookings.list()).bookings.find((b) => b.email === email);
  const mine = () => sent.filter((m) => m.to === email).map((m) => m.subject);
  t = start - 20 * HOUR;
  await bookings.remind();
  assert.ok(!mine().includes('A sua sessão está quase'), 'só para sessões confirmadas');
  await bookings.act(id, 'confirmar');
  t = start - 40 * HOUR;
  assert.equal(await bookings.remind(), 0, 'cedo demais');
  t = start - 20 * HOUR;
  broken = true;
  assert.equal(await bookings.remind(), 0);
  broken = false;
  assert.deepEqual(await Promise.all([bookings.remind(), bookings.remind()]).then((r) => r.sort()), [0, 1], 'nunca seguem dois');
  assert.equal(await bookings.remind(), 0);
  assert.match(sent.at(-1).text, /lugar sossegado[\s\S]*convite-sessao1/);
  t = start + 24 * HOUR;
  assert.equal(await bookings.remind(), 0);
  t = start + 50 * HOUR;
  assert.equal(await bookings.remind(), 1);
  assert.match(sent.at(-1).text, /1411/);
  assert.equal(await bookings.remind(), 0);
  assert.equal(cleanBusiness({ ...BUSINESS, prepare: '' }).prepare, '', 'o terapeuta pode desligar');
  assert.ok(cleanBusiness(BUSINESS).prepare);
};
const moving = async (store) => {
  let t = Date.parse('2027-02-01T10:00:00Z');
  const sent = [];
  const links = {
    site: () => 's', agenda: () => 'a', booking: (id) => `marcacao-${id}`, newSession: (start) => `s-${start}`,
    lasts: (id, until) => Number(id.slice(2)) + 30 * 24 * HOUR > until, session: (id) => ({ guestUrl: `convite-${id}` }),
  };
  const bookings = createBookings({ store, links, now: () => t, mail: async (m) => { sent.push(m); } });
  await bookings.save(BUSINESS);
  const { days } = await bookings.slots('ind');
  const [a, b] = [days[2].slots[0], days[4].slots[0]];
  for (const [start, email] of [[a, 'rita@exemplo.pt'], [b, 'gil@exemplo.pt']]) await bookings.request({ service: 'ind', start, name: 'X', email, consent: true });
  const { id } = (await bookings.list()).bookings.find((x) => x.email === 'rita@exemplo.pt');
  const sessionId = (await bookings.act(id, 'confirmar')).booking.sessionId;
  assert.equal((await bookings.view(id)).session, null, 'a ligação só aparece no dia');
  assert.equal((await bookings.forSession(sessionId)).status, 'confirmada');

  // Meia hora depois também serve, embora toque na hora que é sua
  const free = (await bookings.slotsToMove(id)).days.flatMap((d) => d.slots);
  assert.ok(free.includes(a + HOUR / 2) && !free.includes(a) && !free.includes(b));
  await assert.rejects(bookings.moveByClient(id, b), /ocupada/);
  await assert.rejects(bookings.moveByClient(id, a), /ocupada/);
  assert.equal((await bookings.moveByClient(id, a + HOUR / 2)).status, 'pedido');
  assert.deepEqual(sent.slice(-2).map((m) => m.subject).sort(), ['Pediu outra hora', 'Um cliente pediu outra hora']);
  assert.equal((await bookings.forSession(sessionId)).status, 'pedido');
  assert.equal((await bookings.act(id, 'confirmar')).booking.sessionId, sessionId, 'a mesma ligação');
  t = a - 2 * HOUR;
  assert.equal((await bookings.view(id)).session, `convite-${sessionId}`);
  t = a + HOUR;
  await assert.rejects(bookings.moveByClient(id, b + HOUR), /já não pode/);
};
test('o cliente muda a hora e o terapeuta volta a confirmar', () => moving(memoryBookings()));

const forgetting = async (store) => {
  let t = Date.parse('2027-03-01T10:00:00Z');
  const DAY = 24 * HOUR;
  const bookings = createBookings({ store, links: { site: () => 's', agenda: () => 'a', booking: () => 'm', session: () => null }, now: () => t, mail: async () => {} });
  await bookings.save(BUSINESS);
  const start = (await bookings.slots('ind')).days[0].slots[0];
  await bookings.request({ service: 'ind', start, name: 'Ivo', email: 'ivo@exemplo.pt', consent: true });
  const has = async () => (await bookings.list()).bookings.some((b) => b.email === 'ivo@exemplo.pt');
  const names = async () => (await bookings.list()).consents.map((c) => c.name);
  const given = { sessionId: 's1', pid: 'p1', name: 'Ivo', version: 'v1' };
  await bookings.consent(given);
  const first = t;
  t += 10 * DAY;
  await bookings.consent(given);
  await bookings.consent({ ...given, pid: 'p2', name: 'Rui' });
  assert.deepEqual((await bookings.list()).consents.map((c) => [c.name, c.at]), [['Rui', t], ['Ivo', first]], 'voltar a entrar não muda a primeira data');
  t = start + 364 * DAY;
  await bookings.forget();
  assert.ok(await has());
  assert.equal((await names()).length, 2);
  t = start + 367 * DAY;
  await bookings.forget();
  assert.equal(await has(), false, 'a marcação apaga-se ao fim de 12 meses');
  t = first + 376 * DAY;
  await bookings.forget();
  assert.deepEqual(await names(), []);
};
test('marcações e consentimentos apagam-se ao fim de 12 meses', () => forgetting(memoryBookings()));

const portrait = async (t, store) => {
  const { post, token, site } = await serve(t, store);
  const send = (photo, who = token) => post('/api/negocio/foto', { token: who, photo });
  assert.equal((await send(dataUrl(JPEG), 'x')).status, 401, 'só o terapeuta muda a foto');
  assert.equal((await send(dataUrl(JPEG, 'svg+xml'))).status, 400);
  assert.equal((await send(dataUrl(Buffer.from('<script>')))).status, 400, 'tem de ser mesmo um JPEG');
  assert.equal((await send(dataUrl(Buffer.concat([JPEG, Buffer.alloc(350 * 1024)])))).status, 400, 'demasiado grande');
  const { photo } = await send(dataUrl(JPEG));
  await post('/api/negocio', { token, business: { ...BUSINESS, open: false } });
  assert.equal((await post('/api/servicos')).photo, undefined, 'com as marcações fechadas não se anuncia');
  await post('/api/negocio', { token, business: BUSINESS });
  assert.equal((await post('/api/servicos')).photo, photo, 'guardar as definições não perde a foto');
  const res = await fetch(site + photo);
  assert.equal(res.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), JPEG);
  const next = (await send(dataUrl(Buffer.concat([JPEG, Buffer.from('2')])))).photo;
  assert.notEqual(next, photo);
  assert.equal((await fetch(site + photo)).status, 404, 'a antiga desaparece');
  assert.equal((await send(null)).photo, null);
  assert.equal((await fetch(site + next)).status, 404);
  assert.equal((await post('/api/servicos')).photo, null);
};
test('a foto do terapeuta', (t) => portrait(t, memoryBookings()));

test('emails da véspera e de dois dias depois', () => reminders(memoryBookings()));

test('do pedido à confirmação e ao cancelamento', (t) => flow(t, memoryBookings()));
test('as marcações numa base Postgres', { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  const pool = await openDatabase(process.env.TEST_DATABASE_URL);
  t.after(() => pool.end());
  await pool.query('drop table if exists marcacoes, negocio, consentimentos, foto_terapeuta, texto_privacidade');
  const store = postgresBookings(pool);
  assert.equal(await store.privacy(), null);
  for (const page of [{ text: 'Um', at: 1000 }, { text: 'Dois', at: 2000 }]) {
    await store.setPrivacy(page);
    assert.deepEqual(await store.privacy(), page);
  }
  await store.setPrivacy(null);
  assert.equal(await store.privacy(), null);
  await flow(t, postgresBookings(pool));
  await portrait(t, postgresBookings(pool));
  await moving(postgresBookings(pool));
  await reminders(postgresBookings(pool));
  await forgetting(postgresBookings(pool));
});

test('limites e site sem marcações', async (t) => {
  const { post, token } = await serve(t, memoryBookings());
  await post('/api/negocio', { token, business: BUSINESS });
  for (let i = 0; i < 10; i++) await post('/api/marcar', { email: `p${i}@exemplo.pt` }, '9.9.9.9');
  assert.equal((await post('/api/marcar', { email: 'x@exemplo.pt' }, '9.9.9.9')).status, 429);
  const app = createApp({});
  const port = await app.listen(0);
  t.after(() => app.close());
  const ask = (path) => fetch(`http://localhost:${port}${path}`, { method: 'POST', body: '{}' });
  assert.equal((await ask('/api/vagas')).status, 503);
  assert.deepEqual(await (await ask('/api/servicos')).json(), { open: false }, 'a página inicial abre sem erros');
});

test('o email de acompanhamento por mudar atualiza-se, e o que o terapeuta escreveu fica', () => {
  const before = EMPTY.follow.replace(/Se quiser, leve[\s\S]*?\n\nSe ficou alguma dúvida/, 'Se ficou alguma pergunta');
  assert.match(EMPTY.follow, /- quarta:/);
  assert.equal(withDefaults({ follow: before }).follow, EMPTY.follow);
  assert.equal(withDefaults({ follow: 'Olá!' }).follow, 'Olá!');
  assert.equal(withDefaults({ follow: '' }).follow, '');
  assert.equal(withDefaults(null).follow, EMPTY.follow);
});
