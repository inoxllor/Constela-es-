// Grupo com quatro navegadores: representante, observador, pedido para parar e imagem inicial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startSession } from './apoio.js';

const { devices } = createRequire(import.meta.url)('playwright');

test('grupo, parar e comparar imagens', { timeout: 280000 }, async (t) => {
  const { host, guest, errors, open, shot, objects, until, at, enter, put, restart } = await startSession(t);
  await put(host, 'Mãe', 640, 420, 0, 90);
  await host.keyboard.press('Escape');
  await put(host, 'Cliente', 900, 420, 0, 90);
  await host.keyboard.press('Escape');

  // Imagem inicial guardada antes dos movimentos
  await host.click('#more');
  await shot(host, 'grupo-menu');
  await host.click('#compare');
  await host.click('#markFirst');
  await host.waitForSelector('#compareChanges >> text=Nada mudou');
  await host.click('#compareDialog >> text=Fechar');

  // Dois participantes pedem para entrar
  await host.click('#more');
  await host.click('#participants');
  const link = await host.inputValue('#groupLink');
  assert.match(link, /\.g\./);
  await host.click('#groupDialog >> text=Fechar');
  const rep = await open({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  await rep.goto(link);
  await shot(rep, 'grupo-entrada');
  await enter(rep, 'Rosa');
  await host.click('#knock >> text=Representa');
  const obs = await open({ viewport: { width: 1000, height: 700 } });
  await obs.goto(link);
  await enter(obs, 'Olga');
  await host.click('#knock >> text=Só observa');
  await obs.waitForSelector('body[data-part=obs]:not(.self-cam)', { state: 'attached' });

  // Vídeo entre todos os que o enviam
  const tiles = (page, n) => until(page, (k) => [...document.querySelectorAll('#groupTiles .tile.on video')].filter((v) => v.videoWidth > 0 && v.currentTime > 0).length === k, n);
  await Promise.all([tiles(host, 1), tiles(guest, 1), tiles(rep, 1), tiles(obs, 2)]);
  for (const p of [rep, obs]) await p.waitForSelector('body.peer-cam', { state: 'attached', timeout: 30000 });

  // A terapeuta dá o lugar da mãe a Rosa, que só mexe nessa figura
  const [mae, cliente] = await objects(host);
  const m = await at(host, mae.id);
  await host.mouse.click(m.x, m.y);
  await host.selectOption('#stand', { label: 'Rosa' });
  await rep.waitForSelector('text=Está no lugar de Mãe');
  await shot(host, 'grupo-computador');
  for (let i = 0; i < 3; i++) await rep.click('#turnRight');
  await until(host, ([id, a]) => Math.abs(window.__sessao.field.get(id).a - a) > 0.7, [mae.id, mae.a]);
  assert.equal(await rep.isDisabled('#label'), true);
  await rep.waitForTimeout(500);
  await shot(rep, 'grupo-representante');
  for (const [page, id] of [[rep, cliente.id], [obs, mae.id]]) {
    const p = await at(page, id);
    const before = await objects(page);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 50, p.y, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.deepEqual(await objects(page), before);
  }
  await shot(obs, 'grupo-observador');
  await shot(guest, 'grupo-cliente');

  // O cliente para. O campo tapa-se a todos menos ao terapeuta, também depois de reiniciar o servidor
  await guest.keyboard.press('Escape');
  await guest.click('#stop');
  for (const p of [guest, rep, obs]) await p.waitForSelector('#veil:not([hidden])');
  await host.waitForSelector('#veilBar >> text=Cliente pediu para parar');
  assert.equal(await host.isVisible('#veil'), false);
  await shot(guest, 'parar-cliente');
  await shot(host, 'parar-terapeuta');
  await restart();
  for (const p of [host, guest, rep, obs]) await p.waitForSelector('#offline', { state: 'hidden', timeout: 30000 });
  await until(host, () => document.querySelectorAll('#groupTiles .tile').length === 2);
  await guest.waitForSelector('#veil:not([hidden])');
  await host.click('#veilOff');
  for (const p of [guest, rep, obs]) await p.waitForSelector('#veil', { state: 'hidden' });

  // Comparação e saída
  await host.keyboard.press('Escape');
  await host.click('#more');
  await host.click('#compare');
  await host.waitForSelector('#compareChanges >> text=/Mãe virou-se para/');
  await shot(host, 'comparar');
  const [file] = await Promise.all([host.waitForEvent('download'), host.click('#compareSave')]);
  assert.match(file.suggestedFilename(), /^inicial-e-atual/);
  if (process.env.SHOTS) await file.saveAs(`${process.env.SHOTS}/comparar-ficheiro.png`);
  await host.click('#compareDialog >> text=Fechar');
  await host.click('#more');
  await host.click('#participants');
  await shot(host, 'grupo-lista');
  await host.click('[aria-label="Retirar Olga"]');
  await obs.waitForSelector('text=Já não está nesta sessão');
  await host.click('#groupDialog >> text=Fechar');
  assert.deepEqual(errors, []);
});
