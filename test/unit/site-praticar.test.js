import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../../scripts/site-praticar.js';

test('a versão de prática não leva chamada, servidor nem endereços absolutos', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'praticar-'));
  t.after(() => rm(dir, { recursive: true }));
  await build(dir);
  assert.deepEqual((await readdir(dir)).sort(), ['audio', 'casos.html', 'css', 'curso.html', 'frases.html', 'guia.html', 'img', 'index.html', 'js', 'sessao.html', 'vendor']);
  const scripts = await readdir(join(dir, 'js'));
  assert.ok(scripts.includes('casos.js') && !scripts.includes('painel.js'));
  for (const f of [...scripts.map((f) => `js/${f}`), 'css/base.css']) {
    assert.doesNotMatch(await readFile(join(dir, f), 'utf8'), /getUserMedia|RTCPeerConnection|new WebSocket|'\/vendor/, f);
  }
});
