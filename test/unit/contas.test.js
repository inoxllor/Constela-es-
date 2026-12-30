import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../lib/app.js';
import { openDatabase } from '../../lib/base-dados.js';
import { memoryBookings } from '../../lib/marcacoes.js';
import { servicesFromEnv } from '../../lib/servicos.js';
import { brevoMail, cleanEmail, createAccounts, memoryStore, postgresStore } from '../../lib/contas.js';

const HOUR = 60 * 60 * 1000;
const codeIn = (mail) => /\b([a-z2-9]{4}-){3}[a-z2-9]{4}\b/.exec(mail.text)[0];

async function serve(t, store = memoryStore()) {
  const sent = [];
  const clock = { ahead: 0 };
  const mail = async (m) => { if (clock.broken) throw new Error('sem email'); sent.push(m); };
  const accounts = createAccounts({ store, mail, site: 'https://exemplo.pt', now: () => Date.now() + clock.ahead });
  const app = createApp({ NODE_ENV: 'production', ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' }, {}, { accounts });
  const port = await app.listen(0);
  t.after(() => app.close());
  let ip = 0;
  // Cada pedido vem de um endereço diferente, exceto quando o teste diz qual.
  const post = (path, body, from = `10.0.0.${++ip}`) => fetch(`http://localhost:${port}${path}`, {
    method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': from },
  });
  const tokenWorks = async (token) => (await post('/api/sessoes', { token })).status === 200;
  return { post, sent, clock, tokenWorks };
}

const flow = async (t, store) => {
  const { post, sent, clock, tokenWorks } = await serve(t, store);
  const email = 'Ana@Exemplo.pt';
  assert.equal((await post('/api/registar', { email, invite: 'errado' })).status, 403);
  assert.equal((await post('/api/registar', { email: 'ana', invite: 'raizes' })).status, 400);
  assert.equal(sent.length, 0);

  assert.equal((await post('/api/registar', { email, invite: 'raizes' })).status, 200);
  assert.equal(sent[0].to, 'ana@exemplo.pt');
  const first = codeIn(sent[0]);
  assert.equal((await post('/api/entrar', { email, code: 'raizes' })).status, 403, 'o código geral já não abre o painel');
  assert.equal((await post('/api/entrar', { code: 'raizes' })).status, 403);
  assert.equal((await post('/api/entrar', { email: 'outra@exemplo.pt', code: first })).status, 403, 'o código é de um só email');
  const login = await (await post('/api/entrar', { email: ' ANA@exemplo.pt ', code: first.toUpperCase() })).json();
  assert.ok(await tokenWorks(login.token));
  assert.equal(await tokenWorks(login.token.replace(/\.(\d+)\.(\d+)\./, '.$1.9.')), false);
  assert.equal((await post('/api/entrar', { email, code: first })).status, 200, 'o mesmo código continua a servir');

  // Recuperar: o antigo só acaba quando o novo é usado
  assert.equal((await post('/api/recuperar', { email })).status, 200);
  await new Promise((r) => setTimeout(r, 60));
  const second = codeIn(sent[1]);
  assert.notEqual(second, first);
  assert.ok(await tokenWorks(login.token), 'um pedido alheio não fecha a conta');
  assert.equal((await post('/api/entrar', { email, code: first })).status, 200);
  const again = await (await post('/api/entrar', { email, code: second })).json();
  assert.ok(await tokenWorks(again.token));
  assert.equal(await tokenWorks(login.token), false, 'as entradas antigas terminam');
  assert.equal((await post('/api/entrar', { email, code: first })).status, 403);

  // Um código por usar expira
  await post('/api/recuperar', { email });
  await new Promise((r) => setTimeout(r, 60));
  clock.ahead = 25 * HOUR;
  assert.equal((await post('/api/entrar', { email, code: codeIn(sent[2]) })).status, 403);
  assert.equal((await post('/api/entrar', { email, code: second })).status, 200);
};

test('registar, entrar e recuperar', (t) => flow(t));

test('o mesmo numa base Postgres', { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  const pool = await openDatabase(process.env.TEST_DATABASE_URL);
  t.after(() => pool.end());
  await pool.query('drop table if exists terapeutas');
  await ownership(postgresStore(pool));
  await flow(t, postgresStore(pool));
});

const ownership = async (store) => {
  const sent = [];
  const make = (owner) => createAccounts({ store, mail: async (m) => { sent.push(m); }, site: 's', owner });
  const accounts = make();
  const enter = async (email) => {
    await accounts.sendCode(email, { create: true });
    return accounts.enter(email, codeIn(sent.at(-1)));
  };
  // Uma conta pedida e nunca usada, por exemplo com o email mal escrito, não conta.
  await accounts.sendCode('engano@exemplo.pt', { create: true });
  const first = await enter('dono@exemplo.pt');
  const other = await enter('colega@exemplo.pt');
  assert.deepEqual([await accounts.isOwner(first.id), await accounts.isOwner(other.id)], [true, false]);
  assert.equal(await accounts.isOwner((await enter('engano@exemplo.pt')).id), false, 'quem entra depois não passa a dono');
  await enter('dono@exemplo.pt');
  assert.equal(await accounts.isOwner(first.id), true, 'nem com um código novo');
  const chosen = make(' Colega@exemplo.pt ');
  assert.deepEqual([await chosen.isOwner(first.id), await chosen.isOwner(other.id)], [false, true]);
};
test('o dono é a primeira conta que entrou, ou a indicada', () => ownership(memoryStore()));

test('só o dono vê a agenda', async (t) => {
  const sent = [];
  const mail = async (m) => { sent.push(m); };
  const accounts = createAccounts({ store: memoryStore(), mail, site: 's' });
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' }, {}, { accounts, booking: { store: memoryBookings(), mail, site: 's' } });
  const port = await app.listen(0);
  t.after(() => app.close());
  const post = async (path, body) => { const r = await fetch(`http://localhost:${port}${path}`, { method: 'POST', body: JSON.stringify(body) }); return { status: r.status, ...await r.json() }; };
  const tokens = [];
  for (const email of ['dono@exemplo.pt', 'colega@exemplo.pt']) {
    await post('/api/registar', { email, invite: 'raizes' });
    tokens.push((await post('/api/entrar', { email, code: codeIn(sent.at(-1)) })).token);
  }
  assert.deepEqual(await Promise.all(tokens.map(async (token) => (await post('/api/eu', { token })).owner)), [true, false]);
  for (const [path, body] of [['/api/agenda', {}], ['/api/negocio', {}], ['/api/negocio', { business: { payment: 'outro' } }], ['/api/agenda/acao', { id: 'x', action: 'apagar' }]]) {
    assert.equal((await post(path, { ...body, token: tokens[1] })).status, 403, path);
  }
  assert.equal((await post('/api/agenda', { token: tokens[0] })).status, 200);
  assert.equal((await post('/api/sessoes', { token: tokens[1] })).status, 200, 'as sessões próprias continuam');
});

test('a recuperação não revela quem tem conta e tem limites', async (t) => {
  const { post, sent, clock } = await serve(t);
  const unknown = await post('/api/recuperar', { email: 'ninguem@exemplo.pt' });
  assert.deepEqual([unknown.status, await unknown.json()], [200, { sent: true }]);
  assert.equal(sent.length, 0);
  for (const s of [200, 200, 429]) assert.equal((await post('/api/recuperar', { email: 'ninguem@exemplo.pt' })).status, s);
  for (let i = 0; i < 10; i++) await post('/api/recuperar', { email: `p${i}@exemplo.pt` }, '9.9.9.9');
  assert.equal((await post('/api/recuperar', { email: 'mais@exemplo.pt' }, '9.9.9.9')).status, 429);
  for (let i = 0; i < 10; i++) await post('/api/registar', { email: 'a@exemplo.pt', invite: `x${i}` }, '8.8.8.8');
  assert.equal((await post('/api/registar', { email: 'a@exemplo.pt', invite: 'raizes' }, '8.8.8.8')).status, 429);
  clock.broken = true;
  assert.equal((await post('/api/registar', { email: 'b@exemplo.pt', invite: 'raizes' })).status, 503);
});

test('sem contas configuradas, tudo fica como estava', async (t) => {
  assert.deepEqual(await servicesFromEnv({ DATABASE_URL: 'x', BREVO_API_KEY: 'y' }), {});
  const app = createApp({ NODE_ENV: 'production', ACCESS_CODE: 'raizes' });
  const port = await app.listen(0);
  t.after(() => app.close());
  const post = (path, body) => fetch(`http://localhost:${port}${path}`, { method: 'POST', body: JSON.stringify(body) });
  assert.equal((await post('/api/registar', { email: 'a@b.pt', invite: 'raizes' })).status, 404);
  assert.equal((await post('/api/entrar', { code: 'raizes' })).status, 200);
});

test('emails e envio', async () => {
  assert.equal(cleanEmail(' Ana.Silva+x@Exemplo.PT '), 'ana.silva+x@exemplo.pt');
  for (const bad of ['', 'ana', 'a@b', 'a b@c.pt', 'a@b.pt,c@d.pt', 'a@b.pt\nBcc: x@y.pt', '<a@b.pt>', null, {}]) assert.equal(cleanEmail(bad), null, String(bad));
  const calls = [];
  const mail = brevoMail({ key: 'chave', from: 'eu@exemplo.pt' }, async (...a) => { calls.push(a); return { ok: calls.length === 1, status: 401 }; });
  await mail({ to: 'ana@exemplo.pt', subject: 'S', text: 'T' });
  const [url, { headers, body }] = calls[0];
  assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(headers['api-key'], 'chave');
  assert.deepEqual(JSON.parse(body), { sender: { name: 'Constelações', email: 'eu@exemplo.pt' }, to: [{ email: 'ana@exemplo.pt' }], subject: 'S', textContent: 'T' });
  await assert.rejects(mail({ to: 'ana@exemplo.pt', subject: 'S', text: 'T', replyTo: 'terapeuta@exemplo.pt' }), /401/);
  assert.deepEqual(JSON.parse(calls[1][1].body).replyTo, { email: 'terapeuta@exemplo.pt' });
});
