import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../lib/app.js';
import { memoryBookings } from '../../lib/marcacoes.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');

test('o terapeuta muda a página de privacidade no telemóvel', { timeout: 60000 }, async (t) => {
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'teste' }, {}, { booking: { store: memoryBookings(), mail: async () => {}, site: '' } });
  const site = `http://localhost:${await app.listen(0)}`;
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await app.close(); });
  const errors = [];
  const context = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 740 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (p, name, full = false) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: full }); };

  await page.goto(`${site}/entrar`);
  await page.fill('#code', 'raizes');
  await page.tap('#submit');
  await page.tap('text=Agenda');
  await page.tap('[data-tab=privacy]');
  const part = (title) => page.locator('.part', { has: page.locator(`summary:text-is("${title}")`) });
  await part('Quem recebe os dados').waitFor();
  assert.equal(await page.isVisible('#privacyRestore'), false);
  await shot(page, 'privacidade-seccoes');
  await part('Quem recebe os dados').locator('summary').tap();
  const text = part('Quem recebe os dados').locator('textarea');
  assert.match(await text.inputValue(), /- \*\*ExpressTURN:\*\*/);
  await text.fill(`${await text.inputValue()}\n- **O meu contabilista:** trata das faturas.`);
  await page.waitForSelector('#privacyState >> text=Tem alterações por guardar.');
  await shot(page, 'privacidade-editar');
  await page.tap('#privacyAdd');
  await page.tap('#privacySave');
  await page.waitForSelector('#privacyState.wrong >> text=Falta o título');
  await page.locator('.part input').last().fill('Uma secção minha');
  await page.locator('.part textarea').last().fill('Um parágrafo.\n\nOutro, com [ligação](https://exemplo.pt).');
  await page.tap('#privacySave');
  await page.waitForSelector('#privacyState >> text=já mostra este texto');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);

  const reader = await context.newPage();
  await reader.goto(`${site}/privacidade`);
  await reader.waitForSelector('li >> text=O meu contabilista: trata das faturas.');
  await reader.waitForSelector('h2 >> text=Uma secção minha');
  assert.equal(await reader.getAttribute('a:text-is("ligação")', 'href'), 'https://exemplo.pt');
  assert.ok(await reader.isVisible('h2 >> text=Quem trata os seus dados'));
  await shot(reader, 'privacidade-pagina', true);

  // Volta mais tarde, retira a secção, e por fim repõe o texto de origem
  await page.reload();
  await page.tap('[data-tab=privacy]');
  await part('Uma secção minha').locator('summary').tap();
  await part('Uma secção minha').locator('.danger').tap();
  await page.tap('text=Retirar? Toque outra vez');
  await page.tap('#privacySave');
  await page.waitForSelector('#privacyState >> text=já mostra este texto');
  await reader.reload();
  assert.equal(await reader.locator('h2 >> text=Uma secção minha').count(), 0);
  await page.tap('#privacyRestore');
  await page.tap('#privacyRestore');
  await page.waitForSelector('text=Voltou o texto de origem.');
  await reader.reload();
  assert.equal(await reader.locator('text=O meu contabilista').count(), 0);
  assert.deepEqual(errors, []);
});
