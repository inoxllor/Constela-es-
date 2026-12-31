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
  assert.deepEqual((await readdir(dir)).sort(), ['404.html', 'audio', 'casos.html', 'css', 'curso.html', 'frases.html', 'googleedf170944d6acc1e.html', 'guia.html', 'img', 'index.html', 'js', 'sessao.html', 'site.webmanifest', 'sitemap.xml', 'sw.js', 'vendor']);
  const { FILES, AUDIO } = new Function('self', `${await readFile(join(dir, 'sw.js'), 'utf8')}; return { FILES, AUDIO };`)({ addEventListener() {} });
  assert.equal(await readFile(join(dir, 'googleedf170944d6acc1e.html'), 'utf8'), 'google-site-verification: googleedf170944d6acc1e.html');
  // O mapa do site tem de listar as páginas que aceitam aparecer nas pesquisas, e só essas.
  const listed = [...(await readFile(join(dir, 'sitemap.xml'), 'utf8')).matchAll(/<loc>https:\/\/inoxllor\.github\.io\/Constela-es-\/([^<]*)<\/loc>/g)].map(([, f]) => f || 'index.html').sort();
  const open = [];
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.html') && !x.startsWith('google')).sort()) if (!(await readFile(join(dir, f), 'utf8')).includes('content="noindex"')) open.push(f);
  assert.deepEqual(listed, open);
  assert.ok(!FILES.some((f) => f.startsWith('google')));
  for (const f of FILES.slice(1)) await readFile(join(dir, f));
  assert.ok(FILES.includes('curso.html') && !FILES.some((f) => f.endsWith('.mp3')) && AUDIO['audio/m7b.mp3']);
  const first = await readFile(join(dir, 'curso.html'), 'utf8');
  assert.match(first, /og:image" content="https:\/\/inoxllor.github.io\/Constela-es-\/img\/partilha-pratica.jpg/);
  assert.doesNotMatch(await readFile(join(dir, 'sessao.html'), 'utf8'), /partilha-sessoes/);
  // As páginas públicas podem aparecer nas pesquisas; o campo e a página de erro não
  for (const f of ['index.html', 'curso.html', 'casos.html', 'frases.html', 'guia.html']) assert.doesNotMatch(await readFile(join(dir, f), 'utf8'), /noindex/, f);
  for (const f of ['sessao.html', '404.html']) assert.match(await readFile(join(dir, f), 'utf8'), /noindex/, f);
  assert.match(await readFile(join(dir, 'index.html'), 'utf8'), /Por <a href="[^"]+" rel="noopener">O Lugar de Cada Um<\/a>/);
  const scripts = await readdir(join(dir, 'js'));
  assert.ok(scripts.includes('casos.js') && !scripts.includes('painel.js'));
  for (const f of [...scripts.map((f) => `js/${f}`), 'css/base.css']) {
    assert.doesNotMatch(await readFile(join(dir, f), 'utf8'), /getUserMedia|RTCPeerConnection|new WebSocket|'\/vendor/, f);
  }
});
