// A versão do GitHub Pages: ficheiros simples, numa subpasta, sem servidor da aplicação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../../scripts/site-praticar.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
const PREFIX = '/Constela-es-/';

test('praticar no GitHub Pages, no telemóvel', { timeout: 100000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'praticar-'));
  t.after(() => rm(dir, { recursive: true }));
  await build(dir);
  const missing = [];
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    try {
      assert.ok(pathname.startsWith(PREFIX));
      const file = pathname.slice(PREFIX.length) || 'index.html';
      const body = await readFile(join(dir, file));
      res.writeHead(200, { 'Content-Type': TYPES[file.split('.').pop()] }).end(body);
    } catch {
      missing.push(pathname);
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, r));
  const site = `http://localhost:${server.address().port}${PREFIX}`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  t.after(async () => { await browser.close(); server.close(); });
  const page = await (await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: process.env.SHOTS ? 2 : 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async (name) => { if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };

  // Abre sem código de entrada e o tutorial reconhece os passos
  await page.goto(site);
  await shot('tutorial-inicio');
  await page.tap('text=Conhecer o campo');
  await page.waitForSelector('#caseBox >> text=Passo 1 de 7');
  await shot('tutorial-passo');
  const add = async (label, x, y) => {
    await page.tap('#add');
    await page.tap(`#presets button:text-is("${label}")`);
    await page.tap('#field', { position: { x, y } });
    await page.tap('#deselect');
  };
  const nextStep = async (n) => {
    await page.waitForSelector(`#hintsOpen >> text=Passo ${n} feito`);
    await page.tap('#hintsOpen');
    await page.tap('text=Passo seguinte');
    await page.waitForSelector(`#caseBox >> text=Passo ${n + 1} de 7`);
  };
  await add('Cliente', 200, 400);
  await nextStep(1);
  await add('Mãe', 120, 460);
  await nextStep(2);
  await page.tap('text=Saltar este passo');
  await page.waitForSelector('#caseBox >> text=Passo 4 de 7');
  await page.goto(site);
  await page.tap('text=Ler o guia');
  await page.waitForSelector('text=Receber o cliente');
  await page.tap('text=Voltar à prática');
  await page.tap('text=Costas com costas');
  await page.tap('.option >> text=O casal não se vê');
  await page.waitForSelector('text=É essa a leitura proposta.');
  for (const id of ['#videos', '#lobby', '.dock [data-media=audio]', '.dock [data-media=video]']) assert.equal(await page.isVisible(id), false, id);
  await shot('github-caso');
  await page.tap('text=Concluir a prática');
  await page.waitForSelector('text=/Praticado a/');
  assert.equal(page.url(), site);

  await page.tap('#free');
  await page.waitForSelector('#caseBox >> text=O campo ainda está vazio');
  await page.tap('#add');
  await page.tap('#presets button:text-is("Mãe")');
  await page.tap('#field', { position: { x: 200, y: 300 } });
  await page.waitForFunction(() => window.__sessao.field.list().length === 1);
  await page.tap('#deselect');
  await page.tap('#more');
  await page.tap('#leavePractice');
  await page.waitForSelector('#studies >> text=1 representante');
  await shot('github-inicio');

  await page.tap('text=Frases e soluções');
  await page.waitForSelector('#base >> text=Filho entre os pais');
  await page.tap('text=Voltar à prática');
  await page.waitForSelector('#studies li');

  // Um endereço de sessão real não tem para onde ir aqui
  await page.goto(`${site}sessao.html#abc.t.def`);
  await page.waitForURL(site);
  assert.deepEqual(missing.filter((p) => p !== '/favicon.ico'), []);
  assert.deepEqual(errors, []);
});
