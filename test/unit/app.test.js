import test from 'node:test';
import assert from 'node:assert/strict';
import { codeHash, newCode } from '../../lib/keys.js';
import { createApp } from '../../lib/app.js';

async function serve(t, env, access) {
  const app = createApp(env, access);
  const port = await app.listen(0);
  t.after(() => app.close());
  const base = `http://localhost:${port}`;
  const post = (path, body) => fetch(base + path, { method: 'POST', body: JSON.stringify(body) });
  return { base, post, open: (code) => post('/api/entrar', { code }) };
}

test('em produção só abre sessões quem tem o código', async (t) => {
  const { open } = await serve(t, { NODE_ENV: 'production', ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' });
  assert.equal((await open('errado')).status, 403);
  const ok = await open('raizes');
  assert.equal(ok.status, 200);
  assert.ok((await ok.json()).token);
  for (let i = 0; i < 10; i++) await open('errado');
  assert.equal((await open('raizes')).status, 429);
});

test('o código gerado funciona só pela sua impressão', async (t) => {
  const code = newCode();
  assert.match(code, /^([a-z2-9]{4}-){3}[a-z2-9]{4}$/);
  const access = { codeHash: codeHash(code) };
  const { open } = await serve(t, { NODE_ENV: 'production' }, access);
  assert.equal((await open(newCode())).status, 403);
  assert.equal((await open(access.codeHash)).status, 403);
  assert.equal((await open(code)).status, 200);
  assert.equal((await open(` ${code.toUpperCase().replaceAll('-', ' ')} `)).status, 200);
  const own = await serve(t, { NODE_ENV: 'production', ACCESS_CODE: 'raizes' }, access);
  assert.equal((await own.open(code)).status, 403);
  assert.equal((await own.open('raizes')).status, 200);
});

test('só o terapeuta cria, consulta e gere sessões', async (t) => {
  const { post, open } = await serve(t, { NODE_ENV: 'production', ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' });
  const { token } = await (await open('raizes')).json();
  for (const bad of [undefined, '', 'zzzzzzz.abc', token.replace(/^./, 'z')]) {
    for (const p of ['/api/sessoes', '/api/estado', '/api/acao']) assert.equal((await post(p, { token: bad })).status, 401);
  }
  const s = await (await post('/api/sessoes', { token })).json();
  const status = async () => (await (await post('/api/estado', { token, ids: [s.id] })).json()).sessions[s.id];
  assert.deepEqual(await status(), { host: false, guest: null, waiting: [], group: [] });
  assert.equal((await post('/api/acao', { token, id: s.id, key: s.guestKey, action: 'end' })).status, 403);
  assert.equal((await post('/api/acao', { token, id: s.id, key: s.hostKey, action: 'end' })).status, 200);
  assert.deepEqual(await status(), { ended: true });

  const other = await serve(t, { NODE_ENV: 'production', ACCESS_CODE: 'novo', SESSION_SECRET: 'x' });
  assert.equal((await other.post('/api/sessoes', { token })).status, 401, 'trocar o código invalida as entradas antigas');
});

test('em produção sem código configurado fica fechado', async (t) => {
  const { open } = await serve(t, { NODE_ENV: 'production' });
  assert.equal((await open('')).status, 503);
});

test('serve as páginas e nada fora das pastas públicas', async (t) => {
  const { base } = await serve(t, {});
  for (const p of ['/', '/sessao', '/painel', '/frases', '/praticar', '/casos', '/guia', '/entrar', '/marcar', '/marcacao', '/agenda', '/privacidade', '/js/field.js', '/vendor/three/three.module.js', '/vendor/alegreya/alegreya-latin-500-normal.woff2']) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  for (const p of ['/server.js', '/..%2fserver.js', '/vendor/three/..%2f..%2f..%2fserver.js', '/package.json']) {
    assert.equal((await fetch(base + p)).status, 404, p);
  }
  assert.equal((await fetch(`${base}/%E0%A4%A`)).status, 400);
});

test('sem consentimento, o convite não abre a sessão', async (t) => {
  const { CONSENT } = await import('../../public/js/shared.js');
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' });
  const port = await app.listen(0);
  t.after(() => app.close());
  const post = async (path, body) => (await fetch(`http://localhost:${port}${path}`, { method: 'POST', body: JSON.stringify(body) })).json();
  const { token } = await post('/api/entrar', { code: 'raizes' });
  const s = await post('/api/sessoes', { token });
  const answer = (hello) => new Promise((done) => {
    const ws = new WebSocket(`ws://localhost:${port}/tempo-real`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', id: s.id, ...hello }));
    ws.onmessage = (e) => { done(JSON.parse(e.data).t); ws.close(); };
    ws.onclose = (e) => done(e.reason);
  });
  assert.equal(await answer({ role: 'guest', key: s.guestKey }), 'consent');
  assert.equal(await answer({ role: 'group', key: s.groupKey, consent: 'antigo' }), 'consent');
  assert.equal(await answer({ role: 'guest', key: s.guestKey, consent: CONSENT }), 'waiting');
  assert.equal(await answer({ role: 'host', key: s.hostKey }), 'welcome');
});
