// Rede que cai, casal, pausa pedida pelo cliente, teclado e código para continuar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, connect } from 'node:net';
import { createRequire } from 'node:module';
import { startSession } from './apoio.js';

const { devices } = createRequire(import.meta.url)('playwright');
const phone = { ...devices['Pixel 7'], deviceScaleFactor: 1 };

test('rede que cai sem avisar', { timeout: 120000 }, async (t) => {
  const { host, base, open, until, enter, put } = await startSession(t, { alone: true });
  const link = await host.inputValue('#link');
  // Uma passagem que deixa de entregar dados sem fechar a ligação, como uma rede móvel que se perde.
  let dead = false;
  const pass = createServer((a) => {
    const b = connect(Number(new URL(base).port), 'localhost');
    a.on('data', (d) => dead || b.write(d));
    b.on('data', (d) => dead || a.write(d));
    for (const [x, y] of [[a, b], [b, a]]) { x.on('error', () => {}); x.on('close', () => { if (!dead) y.destroy(); }); }
  });
  await new Promise((ok) => pass.listen(0, ok));
  t.after(() => pass.close());
  const guest = await open(phone);
  await guest.goto(link.replace(new URL(base).port, pass.address().port));
  await enter(guest, 'Ana');
  await host.click('#knock >> text=Autorizar');
  await put(host, 'Mãe', 640, 420);
  await until(guest, () => window.__sessao.field.list().length === 1);

  dead = true;
  const since = Date.now();
  await put(guest, 'Pai', 150, 450);
  // O aviso ao terapeuta dura poucos segundos e pode sair antes de o cliente saber: espera-se pelos dois ao mesmo tempo.
  const left = host.waitForSelector('text=Ana saiu da sessão', { timeout: 40000 });
  left.catch(() => {});
  await guest.waitForSelector('#offline:not([hidden])', { timeout: 20000 });
  const seen = Date.now() - since;
  // No pior caso, 4 s até ao próximo sinal e 12 s até se notar o silêncio (net.js). O resto é folga para máquinas lentas.
  assert.ok(seen < 18000, `o cliente soube em ${seen} ms`);
  await left;
  assert.equal(await guest.isDisabled('#add'), true);
  dead = false;
  await guest.waitForSelector('text=O que moveu sem rede não chegou', { timeout: 25000 });
  await until(guest, () => window.__sessao.field.list().length === 1);
});

test('casal, pausa, teclado e código para continuar', { timeout: 200000 }, async (t) => {
  const { host, guest, base, errors, open, shot, objects, until, enter } = await startSession(t);
  const link = guest.url();

  // Só com o teclado
  await host.keyboard.press('Escape');
  for (const label of ['Cliente', 'Mãe']) {
    await host.focus('#add');
    await host.keyboard.press('Enter');
    await host.focus(`#presets button:text-is("${label}")`);
    await host.keyboard.press('Enter');
    await host.keyboard.press('Enter');
  }
  await until(guest, () => window.__sessao.field.list().length === 2);
  const [a, b] = await objects(host);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 0.9, 'não ficam uma em cima da outra');
  await host.keyboard.press('ArrowLeft');
  await until(host, ([id, x]) => window.__sessao.field.get(id).x < x, [b.id, b.x]);

  // A segunda pessoa do casal: vê, ouve e move como a primeira
  const par = await open(phone);
  await par.goto(link);
  await enter(par, 'Rui');
  await host.waitForSelector('#knock >> text=Autorize só se vier com Cliente');
  assert.match(await host.title(), /^\(1\) Rui quer entrar/);
  await shot(host, 'casal-pedido');
  await host.click('#knock >> text=Entram juntos');
  const tiles = (page, n) => until(page, (k) => [...document.querySelectorAll('#groupTiles .tile.on video')].filter((v) => v.videoWidth > 0).length === k, n);
  await Promise.all([tiles(host, 1), tiles(guest, 1), tiles(par, 1)]);
  await par.waitForSelector('body.peer-cam', { state: 'attached', timeout: 30000 });
  await par.click('#add');
  await par.click('#presets button:text-is("Pai")');
  await par.click('#placeCentre');
  for (const p of [host, guest]) await until(p, () => window.__sessao.field.list().length === 3);
  await shot(par, 'casal-telemovel');
  await par.keyboard.press('Escape');
  await guest.click('#chatOpen');
  await guest.fill('#chatText', 'Olá');
  await guest.click('#chatForm .primary');
  await par.click('#chatOpen');
  await par.waitForSelector('#chatList li:not(.mine) >> text=Olá');
  await par.click('#chatClose');
  await guest.click('#chatClose');

  // Parar e dizer que já pode continuar
  await guest.click('#stop');
  await par.waitForSelector('#veil:not([hidden])');
  assert.equal(await par.isVisible('#ready'), false);
  await shot(guest, 'pausa-telemovel');
  await guest.click('#ready');
  await host.waitForSelector('#veilBar >> text=Cliente diz que podem continuar');
  await host.click('#veilOff');
  await guest.waitForSelector('#veil', { state: 'hidden' });

  assert.match(await host.innerText('#clock'), /Faltam (5\d|60) min/);
  assert.equal(await guest.isVisible('#clock'), false);
  await host.click('#more');
  await shot(host, 'menu-grupos');
  await host.selectOption('#duration', '30');
  await host.waitForSelector('#clock >> text=/Faltam (2\\d|30) min/');

  // Terminar com código, e continuar numa sessão nova
  const saved = await objects(host);
  await host.click('#leave');
  await shot(host, 'terminar');
  await host.click('#endYes');
  await guest.waitForSelector('text=A sessão terminou');
  const code = await guest.inputValue('#noticeCodeValue');
  assert.ok(code.length > 60 && !code.includes('Pai'));
  await shot(guest, 'codigo-telemovel');
  await host.goto(`${base}/painel`);
  await host.click('text=Criar sessão');
  await enter(host, 'Terapeuta');
  await host.waitForSelector('#inviteDialog[open]');
  const next = await host.inputValue('#link');
  await guest.goto(next);
  // O mesmo separador recomeça com o convite novo, já com o nome da última vez.
  await guest.waitForFunction(() => document.querySelector('#name')?.value === 'Cliente' && document.querySelector('#name').checkVisibility());
  await guest.click('text=Tenho um código');
  await guest.fill('#resumeCode', code);
  await shot(guest, 'codigo-entrada');
  await enter(guest, 'Cliente');
  await host.click('#knock >> text=Autorizar');
  await until(host, () => window.__sessao.field.list().length === 3);
  assert.deepEqual((await objects(host)).map((o) => o.label), saved.map((o) => o.label));

  // E pelo painel, noutro aparelho do terapeuta
  await host.goto(`${base}/painel`);
  await host.click('#resume');
  await host.fill('#resumeCode', 'errado');
  await host.click('text=Montar o campo');
  await host.waitForSelector('text=Este código não está completo');
  await host.fill('#resumeCode', code);
  await host.click('text=Montar o campo');
  await enter(host, 'Terapeuta');
  await until(host, () => window.__sessao.field?.list().length === 3);
  assert.deepEqual(errors.filter((e) => !/status of 400/.test(e)), []);
});

test('ecrãs estreitos: nada fica cortado', { timeout: 60000 }, async (t) => {
  const { base, open, shot, host } = await startSession(t, { alone: true });
  const token = await host.evaluate(() => localStorage.getItem('terapeuta'));
  await host.goto(`${base}/painel`);
  const url = await host.getAttribute('a:text-is("Entrar")', 'href');
  await host.goto('about:blank');
  for (const width of [320, 344, 360]) {
    const page = await open({ viewport: { width, height: 640 }, isMobile: true, hasTouch: true });
    await page.goto(base);
    await page.evaluate((v) => localStorage.setItem('terapeuta', v), token);
    await page.goto(base + url);
    await page.click('#enter');
    await page.click('text=Entrar sem som');
    await page.click('#inviteDialog >> text=Fechar');
    await page.click('#add');
    await page.waitForTimeout(200);
    await shot(page, `estreito-colocar-${width}`);
    await page.click('#presets button:text-is("Mãe")');
    assert.ok(await page.evaluate(() => document.querySelector('#placeBar').offsetHeight < 130), 'a barra de colocar deixa ver o campo');
    assert.equal(await page.isVisible('#empty'), false);
    await shot(page, `estreito-barra-${width}`);
    await page.click('#placeCentre');
    await page.waitForSelector('#panel:not([hidden])');
    const cut = await page.evaluate(() => [...document.querySelectorAll('#panel button, #panel input, .dock button, .videos button')]
      .filter((e) => e.checkVisibility()).filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth - 8 || r.left < 8; }).map((e) => e.id || e.textContent));
    assert.deepEqual(cut, [], `${width} píxeis`);
    await shot(page, `estreito-${width}`);
    await page.context().close();
  }
});
