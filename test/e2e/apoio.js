// Dois navegadores reais, com câmara e microfone simulados. Requer o Playwright instalado.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../lib/app.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const SHOTS = process.env.SHOTS;


const ENV = { ACCESS_CODE: 'raizes', SESSION_SECRET: 'teste' };

export async function startSession(t, { alone = false } = {}) {
  let app = createApp(ENV);
  const port = await app.listen(0);
  const base = `http://localhost:${port}`;
  const browser = await chromium.launch({
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(async () => { await browser.close(); await app.close(); });

  const errors = [];
  const open = async (options) => {
    const ctx = await browser.newContext({ permissions: ['camera', 'microphone'], ...options });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|status of 403/.test(m.text())) errors.push(m.text()); });
    return page;
  };
  const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
  const objects = (page) => page.evaluate(() => window.__sessao.field.list());
  const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 15000 });
  const at = (page, id, h) => page.evaluate(([i, y]) => window.__sessao.field.screenPosition(i, y), [id, h]);
  const enter = async (page, name) => {
    for (const k of ['audio', 'video']) await page.click(`.mirror [data-media=${k}]`);
    await page.fill('#name', name);
    await page.waitForSelector('body.self-cam');
    if (await page.isVisible('#consent')) await page.check('#consent');
    await shot(page, `entrada-${name}`);
    await page.click('#enter');
  };

  const put = async (page, label, x, y, dx = 0, dy = 0) => {
    await page.click('#add');
    if (label === 'Mãe') await shot(page, `colocar-${page === host ? 'computador' : 'telemovel'}`);
    await page.click(`#presets button:text-is("${label}")`);
    const n = (await objects(page)).length;
    await page.mouse.move(x, y);
    await page.mouse.down();
    if (dx || dy) await page.mouse.move(x + dx, y + dy, { steps: 4 });
    await page.mouse.up();
    await until(page, (k) => window.__sessao.field.list().length === k, n + 1);
  };

  // Terapeuta no computador
  const host = await open({ viewport: { width: 1280, height: 800 } });
  await host.goto(`${base}/entrar`);
  await host.fill('#code', 'errado');
  await host.click('text=Entrar no painel');
  await host.waitForSelector('text=não está certo');
  await shot(host, 'inicio');
  await host.fill('#code', 'raizes');
  await host.click('text=Entrar no painel');
  await host.fill('#newName', 'Família da Ana');
  await host.click('text=Criar sessão');
  await enter(host, 'Terapeuta');
  await host.waitForSelector('#inviteDialog[open]');
  await shot(host, 'convite');
  const link = await host.inputValue('#link');

  if (alone) return { host, open, enter, base, errors, shot, objects, until, put };

  // Cliente no telemóvel
  const guest = await open({ ...devices['Pixel 7'], deviceScaleFactor: SHOTS ? 2 : 1 });
  await guest.goto(link);
  await enter(guest, 'Cliente');
  await guest.waitForSelector('text=À espera de autorização');
  assert.equal((await objects(guest)).length, 0);
  await shot(guest, 'espera-telemovel');
  await shot(host, 'pedido-computador');
  await host.click('#knock >> text=Autorizar');

  // Áudio e vídeo chegam dos dois lados
  for (const p of [host, guest]) {
    await p.waitForSelector('body.peer-cam', { state: 'attached', timeout: 30000 });
    await until(p, () => {
      const v = document.getElementById('peerVideo');
      return v.videoWidth > 0 && v.currentTime > 0 && v.srcObject.getAudioTracks().length === 1;
    });
  }
  await shot(guest, 'vazio-telemovel');

  const restart = async () => {
    await app.close();
    await host.waitForSelector('#offline:not([hidden])');
    app = createApp(ENV);
    await app.listen(port);
  };
  return { host, guest, base, errors, open, shot, objects, until, at, enter, put, restart };
}
