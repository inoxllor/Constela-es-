import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { startSession } from './apoio.js';

test('expulsar, pausar, exportar, importar e continuar', { timeout: 120000 }, async (t) => {
  const { host, guest, errors, shot, objects, until, enter, put } = await startSession(t);
  const link = guest.url();

  await put(host, 'Mãe', 640, 520, 0, -90);
  await host.keyboard.press('Escape');
  await put(host, 'Pai', 800, 380, 90, -30);
  await host.keyboard.press('Escape');
  // O servidor arredonda as posições: só depois de os dois terem o mesmo é que se guarda para comparar.
  let saved;
  for (let i = 0; i < 50; i++) {
    saved = await objects(guest);
    if (saved.length === 2 && isDeepStrictEqual(saved, await objects(host))) break;
    await host.waitForTimeout(100);
  }
  assert.deepEqual(await objects(host), saved);

  // Expulsar: sai logo e, para voltar, tem de pedir
  await host.click('#more');
  await shot(host, 'menu');
  await host.click('#expel');
  await host.click('#expelYes');
  await guest.waitForSelector('text=Já não está nesta sessão');
  await until(host, () => !document.body.classList.contains('peer-here'));
  await guest.goto('about:blank');
  await guest.goto(link);
  await enter(guest, 'Ana');
  await guest.waitForSelector('text=À espera de autorização');
  await host.waitForSelector('#knock >> text=Ana quer entrar');

  // O terapeuta pausa e autoriza a partir do painel
  await host.click('#more');
  await host.click('#toPanel');
  await host.waitForSelector('.person.asks');
  await shot(host, 'painel-computador');
  await host.setViewportSize({ width: 412, height: 860 });
  await shot(host, 'painel-telemovel-lista');
  await host.click('text=Autorizar');
  await guest.waitForSelector('#session:not([hidden])');
  await until(guest, () => window.__sessao.field.list().length === 2);

  // Exportar, apagar e importar: o campo volta igual, numa sessão nova
  const [file] = await Promise.all([host.waitForEvent('download'), host.click('text=Exportar')]);
  assert.match(file.suggestedFilename(), /^constelacao-familia-da-ana-\d{4}-\d\d-\d\d\.json$/);
  const path = await file.path();
  const text = await readFile(path, 'utf8');
  assert.deepEqual(JSON.parse(text).representantes, saved);
  assert.doesNotMatch(text, /hostKey|guestKey/);
  await host.click('text=Apagar');
  await host.click('#deleteYes');
  await guest.waitForSelector('text=A sessão terminou');
  await host.waitForSelector('text=Ainda não há sessões');

  await host.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await host.waitForSelector('text=não é uma sessão guardada aqui');
  await host.setInputFiles('#file', path);
  await host.waitForSelector('text=foi importada');
  await host.click('a:text-is("Entrar")');
  await host.click('#enter');
  await host.click('text=Entrar sem som');
  await until(host, () => window.__sessao.field?.list().length === 2);
  assert.deepEqual(await objects(host), saved);
  assert.deepEqual(errors, []);
});
