import test from 'node:test';
import assert from 'node:assert/strict';
import { startSession } from './apoio.js';

test('permissões, regresso após falhas e fim da sessão', { timeout: 120000 }, async (t) => {
  const { host, guest, base, errors, shot, objects, until, at, enter, put, restart } = await startSession(t);

  await put(host, 'Mãe', 640, 520, 0, -90);
  await host.keyboard.press('Escape');
  await until(guest, () => window.__sessao.field.list().length === 1);
  const [mae] = await objects(guest);

  // O terapeuta reserva o movimento
  await host.click('#more');
  await host.click('.check');
  await shot(host, 'menu');
  await until(guest, () => document.getElementById('add').disabled);
  const locked = await objects(guest);
  const p = await at(guest, mae.id);
  await guest.mouse.move(p.x, p.y);
  await guest.mouse.down();
  await guest.mouse.move(p.x + 60, p.y, { steps: 4 });
  await guest.mouse.up();
  await guest.waitForTimeout(400);
  assert.deepEqual(await objects(guest), locked);
  assert.deepEqual(await objects(host), locked);

  // O cliente perde a página e volta: campo e vídeo regressam
  await guest.reload();
  await enter(guest, 'Cliente');
  await until(guest, () => window.__sessao.field?.list().length === 1);
  for (const x of [host, guest]) await x.waitForSelector('body.peer-cam', { state: 'attached', timeout: 30000 });

  // O servidor reinicia: o terapeuta repõe o campo
  await restart();
  await guest.waitForSelector('#offline', { state: 'hidden', timeout: 30000 });
  await host.waitForSelector('#offline', { state: 'hidden', timeout: 30000 });
  await until(guest, () => window.__sessao.field.list().length === 1);
  assert.deepEqual(await objects(host), locked);
  for (const x of [host, guest]) await x.waitForSelector('body.peer-cam', { state: 'attached', timeout: 30000 });

  // Terminar
  await host.click('#field', { position: { x: 60, y: 700 } });
  await host.click('#more');
  await host.click('#leave');
  await host.click('#endYes');
  for (const x of [host, guest]) await x.waitForSelector('text=A sessão terminou');
  await host.click('text=Ir para o painel');
  await host.waitForSelector('text=Terminada');
  await guest.goto(base);
  await shot(guest, 'inicio-telemovel');
  assert.deepEqual(errors, []);
});
