// O áudio de um módulo: tocar, retomar onde ficou, mudar a velocidade, ler o texto e parar ao sair.
import test from 'node:test';
import assert from 'node:assert/strict';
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

  await page.click('.listen >> text=Velocidade: 1×');
  await sound((a) => a.play());
  await page.waitForFunction(() => document.querySelector('.listen audio').currentTime > 0.5);
  assert.equal(await sound((a) => a.playbackRate), 1.25);
  assert.equal(await page.evaluate(() => navigator.mediaSession.metadata.title), '1. Origens e contexto');
  await sound((a) => { a.currentTime = 20; a.pause(); });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('curso')).audio.m1 >= 20);

  await page.click('.transcript summary');
  await page.waitForSelector('.transcript >> text=O que é uma constelação familiar?');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a página sai do ecrã');
  await shot('curso-audio-texto');

  await page.reload();
  await page.waitForSelector('.listen audio');
  const old = await page.$('.listen audio');
  await old.evaluate((a) => a.play());
  await page.waitForFunction(() => document.querySelector('.listen audio').currentTime >= 20);
  await page.evaluate(() => { location.hash = '#m2'; });
  await page.waitForSelector('text=Módulo 2 de 10');
  assert.equal(await old.evaluate((a) => a.paused), true, 'continuou a tocar depois de sair do módulo');
  assert.equal(await page.locator('.listen').count(), 0);
  clean();
});
