// O áudio de um módulo: tocar, retomar onde ficou, mudar a velocidade, ler o texto e parar ao sair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ORDER } from '../../public/js/curso-progresso.js';
import { openPages } from './apoio-pages.js';

test('ouvir um módulo', { timeout: 60000 }, async (t) => {
  const { site, page, shot, clean } = await openPages(t);
  const sound = (read) => page.locator('.listen audio').evaluate(read);
  await page.goto(`${site}curso.html`);
  await page.waitForSelector('.modules li:first-child >> text=com áudio');
  await page.goto(`${site}curso.html#m1`);
  await page.waitForSelector('.listen h2');
  await page.locator('.listen').scrollIntoViewIfNeeded();
  await shot('curso-audio');

  await page.click('text=Mais opções');
  await page.click('.listen >> text=Velocidade: 1×');
  await page.click('.player-bar .play');
  await page.waitForFunction(() => document.querySelector('.listen audio').currentTime > 0.5);
  await page.waitForSelector('[aria-label=Pausar]');
  await sound((a) => { a.currentTime = 40; });
  await page.click('[aria-label="Recuar 15 segundos"]');
  assert.ok(await sound((a) => a.currentTime >= 25 && a.currentTime < 28));
  await page.waitForFunction(() => /^0:2\d \/ 5:\d\d$/.test(document.querySelector('.player-bar .time').textContent));
  await shot('curso-audio-a-tocar');
  assert.equal(await sound((a) => a.playbackRate), 1.25);
  assert.equal(await page.evaluate(() => navigator.mediaSession.metadata.title), 'Origens e contexto');
  await sound((a) => { a.currentTime = 20; a.pause(); });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('curso')).audio.m1 >= 20);

  await page.click('text=Ler o texto do áudio');
  await page.waitForSelector('.transcript >> text=O que é uma constelação familiar?');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a página sai do ecrã');
  await shot('curso-audio-texto');

  await page.reload();
  await page.waitForSelector('.player-bar .play');
  const old = await page.$('.listen audio');
  await old.evaluate((a) => a.play());
  await page.waitForFunction(() => document.querySelector('.listen audio').currentTime >= 20);
  await page.evaluate(() => { location.hash = '#m2'; });
  await page.waitForSelector('text=Módulo 2 de 11');
  assert.equal(await old.evaluate((a) => a.paused), true, 'continuou a tocar depois de sair do módulo');
  // Cada módulo tem o seu áudio, e abre-se de facto
  for (const [i, id] of ORDER.entries()) {
    await page.goto(`${site}curso.html#${id}`);
    await page.waitForSelector(`text=Módulo ${i + 1} de 11`);
    const length = await sound((a) => new Promise((ok, no) => { a.onloadedmetadata = () => ok(a.duration); a.onerror = no; a.preload = 'metadata'; a.load(); }));
    const said = Number(/(\d+) minutos/.exec(await page.innerText('.listen'))[1]);
    assert.ok(Math.abs(length / 60 - said) <= 0.55, `${id}: ${length} s`);
  }
  clean();
});

test('usar o site sem rede, com um áudio guardado', { timeout: 60000 }, async (t) => {
  const { site, page, shot, clean, offline } = await openPages(t);
  await page.goto(site);
  await page.waitForSelector('text=Usar sem rede');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.goto(`${site}curso.html#m2`);
  await page.click('text=Mais opções');
  await page.click('text=Guardar para ouvir sem rede');
  await page.waitForSelector('text=Guardado. Retirar do aparelho');
  offline();
  await page.reload();
  await page.waitForSelector('text=Módulo 2 de 11');
  await page.click('text=Mais opções');
  await page.waitForSelector('text=Guardado. Retirar do aparelho');
  await page.click('.player-bar .play');
  await page.waitForFunction(() => document.querySelector('.listen audio').currentTime > 0.3);
  await page.locator('.listen audio').evaluate((a) => { a.currentTime = 100; });
  await page.waitForFunction(() => document.querySelector('.listen audio').currentTime > 100.3);
  await shot('curso-sem-rede');
  await page.goto(`${site}casos.html`);
  await page.tap('text=Costas com costas');
  await page.waitForSelector('.voices >> text=Tiago (cliente)');
  await page.goto(`${site}curso.html#m3`);
  await page.click('.player-bar .play');
  await page.waitForSelector('text=Não foi possível abrir o áudio');
  assert.deepEqual(clean.missing(), []);
});
