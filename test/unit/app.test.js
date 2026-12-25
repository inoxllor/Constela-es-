import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../lib/app.js';

async function serve(t, env) {
  const app = createApp(env);
  const port = await app.listen(0);
  t.after(() => app.close());
  const base = `http://localhost:${port}`;
  return { base, open: (code) => fetch(`${base}/api/sessoes`, { method: 'POST', body: JSON.stringify({ code }) }) };
}

test('em produção só abre sessões quem tem o código', async (t) => {
  const { open } = await serve(t, { NODE_ENV: 'production', ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' });
  assert.equal((await open('errado')).status, 403);
  const ok = await open('raizes');
  assert.equal(ok.status, 201);
  assert.match((await ok.json()).path, /^\/sessao#[0-9a-f]{18}-\w+\.t\.[\w-]{32}$/);
  for (let i = 0; i < 10; i++) await open('errado');
  assert.equal((await open('raizes')).status, 429);
});

test('em produção sem código configurado fica fechado', async (t) => {
  const { open } = await serve(t, { NODE_ENV: 'production' });
  assert.equal((await open('')).status, 503);
});

test('serve as páginas e nada fora das pastas públicas', async (t) => {
  const { base } = await serve(t, {});
  for (const p of ['/', '/sessao', '/js/field.js', '/vendor/three/three.module.js', '/vendor/alegreya/alegreya-latin-500-normal.woff2']) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  for (const p of ['/server.js', '/..%2fserver.js', '/vendor/three/..%2f..%2f..%2fserver.js', '/package.json']) {
    assert.equal((await fetch(base + p)).status, 404, p);
  }
  assert.equal((await fetch(`${base}/%E0%A4%A`)).status, 400);
});
