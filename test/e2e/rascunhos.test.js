import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../lib/app.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const draft = {
  titulo: 'O irmão mais velho no lugar do pai | Constelação familiar', titulo_br: 'O irmão mais velho no lugar do pai | Constelação familiar',
  guiao: 'Imagine um rapaz de dez anos que confere, todas as noites, se a porta ficou fechada. Os pais separaram-se, e ele passou a tomar conta da casa. Na sua família, alguém cresceu depressa demais?',
  descricao: 'O Tomás tem dez anos e faz de pai.', descricao_br: 'Tomás tem dez anos e faz o papel do pai.', legenda_instagram: 'Quem cuidava de si?', etiquetas: 'constelação familiar, irmãos, separação, estudos',
};

test('o dono pede um rascunho no telemóvel, corrige-o e volta a encontrá-lo', { timeout: 60000 }, async (t) => {
  const real = globalThis.fetch;
  let reply;
  t.mock.method(globalThis, 'fetch', (url, options) => (String(url).includes('generativelanguage') ? new Promise((ok) => { reply = ok; }) : real(url, options)));
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'teste', GEMINI_API_KEY: 'k' });
  const site = `http://localhost:${await app.listen(0)}`;
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); await app.close(); });
  const errors = [];
  const context = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };

  await page.goto(`${site}/entrar`);
  await page.fill('#code', 'raizes');
  await page.tap('#submit');
  await page.tap('text=Rascunhos');
  await page.fill('#topic', 'O irmão mais velho que ficou no lugar do pai');
  await page.tap('#go');
  await page.waitForSelector('#state >> text=A escrever');
  assert.equal(await page.isDisabled('#go'), true);

  // Sai e volta enquanto o Gemini escreve.
  await page.reload();
  await page.waitForSelector('#state >> text=A escrever');
  reply(Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(draft) }] } }] }));
  await page.waitForSelector('#draft h2');
  assert.match(await page.textContent('#warnings'), /estudos/);
  assert.equal(await page.inputValue('#text0'), draft.titulo);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await shot('rascunho-telemovel');

  await page.fill('#text0', 'Outro título');
  await page.reload();
  await page.waitForSelector('#draft h2');
  assert.equal(await page.inputValue('#text0'), 'Outro título');
  assert.deepEqual(errors, []);
});
