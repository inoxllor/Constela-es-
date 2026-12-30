// Monta a versão do GitHub Pages e serve-a numa subpasta, como lá, para testes no navegador.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../../scripts/site-praticar.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', mp3: 'audio/mpeg', png: 'image/png', jpg: 'image/jpeg', webmanifest: 'application/manifest+json', txt: 'text/plain; charset=utf-8' };
const PREFIX = '/Constela-es-/';

export const PHONE = devices['Pixel 7'];

export async function openPages(t, options = PHONE) {
  const dir = await mkdtemp(join(tmpdir(), 'praticar-'));
  t.after(() => rm(dir, { recursive: true }));
  await build(dir);
  const missing = [];
  let down = false;
  const server = createServer(async (req, res) => {
    if (down) return req.socket.destroy();
    const { pathname } = new URL(req.url, 'http://x');
    try {
      assert.ok(pathname.startsWith(PREFIX));
      const file = pathname.slice(PREFIX.length) || 'index.html';
      const body = await readFile(join(dir, file));
      const type = { 'Content-Type': TYPES[file.split('.').pop()] };
      // Como o GitHub Pages: sem pedidos parciais, o áudio não deixa avançar nem retomar.
      const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
      if (!part) return res.writeHead(200, { ...type, 'Accept-Ranges': 'bytes' }).end(body);
      const [from, to] = [Number(part[1]), part[2] ? Number(part[2]) : body.length - 1];
      res.writeHead(206, { ...type, 'Content-Range': `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1));
    } catch {
      missing.push(pathname);
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, r));
  const site = `http://localhost:${server.address().port}${PREFIX}`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  t.after(async () => { await browser.close(); server.close(); });
  const page = await (await browser.newContext({ ...options, deviceScaleFactor: process.env.SHOTS ? 2 : 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async (name) => { if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
  const clean = () => {
    assert.deepEqual(missing.filter((p) => p !== '/favicon.ico'), []);
    assert.deepEqual(errors, []);
  };
  clean.missing = () => missing.filter((p) => p !== '/favicon.ico');
  return { site, page, shot, clean, offline: () => { down = true; } };
}
