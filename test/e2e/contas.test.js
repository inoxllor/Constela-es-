import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../lib/app.js';
import { createAccounts, memoryStore } from '../../lib/contas.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');

test('criar conta, entrar e recuperar no telemóvel', { timeout: 60000 }, async (t) => {
  const sent = [];
  const accounts = createAccounts({ store: memoryStore(), mail: async (m) => { sent.push(m); }, site: 'https://exemplo.pt' });
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'teste' }, {}, { accounts });
  const site = `http://localhost:${await app.listen(0)}`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  t.after(async () => { await browser.close(); await app.close(); });
  const page = await (await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: process.env.SHOTS ? 2 : 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
  const code = () => /\b([a-z2-9]{4}-){3}[a-z2-9]{4}\b/.exec(sent.at(-1).text)[0];

  await page.goto(`${site}/entrar`);
  await page.waitForSelector('#formTitle >> text=Entrar');
  await shot('conta-entrar');
  await page.tap('text=Criar conta');
  await page.fill('#email', 'ana@exemplo.pt');
  await page.fill('#invite', 'raizes');
  await shot('conta-criar');
  await page.tap('text=Receber o meu código');
  await page.waitForSelector('#info >> text=Enviámos um código para ana@exemplo.pt');
  await shot('conta-enviado');
  await page.fill('#code', 'errado');
  await page.tap('#submit');
  await page.waitForSelector('text=O email ou o código não estão certos.');
  const first = code();
  await page.fill('#code', first);
  await page.tap('#submit');
  await page.waitForSelector('text=As suas sessões');

  await page.tap('#logout');
  await page.waitForSelector('#formTitle >> text=Entrar');
  await page.tap('text=Perdi o código');
  await page.fill('#email', 'ana@exemplo.pt');
  await shot('conta-recuperar');
  await page.tap('text=Receber um código novo');
  await page.waitForSelector('#info >> text=recebe um código novo');
  assert.notEqual(code(), first);
  await page.fill('#code', code());
  await page.tap('#submit');
  await page.waitForSelector('text=As suas sessões');
  assert.deepEqual(errors, []);
});
