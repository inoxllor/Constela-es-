import test from 'node:test';
import assert from 'node:assert/strict';
import { startSession } from './apoio.js';

test('os dois colocam, movem, rodam e mudam os representantes', { timeout: 120000 }, async (t) => {
  const { host, guest, errors, shot, objects, until, at, put } = await startSession(t);

  // Colocar, tocando e arrastando para dar direção
  await put(host, 'Cliente', 640, 520, 0, -90);
  await host.keyboard.press('Escape');
  await put(host, 'Mãe', 480, 380, 80, 50);
  await host.keyboard.press('Escape');
  await put(host, 'Pai', 800, 380, 90, -30);
  await until(guest, () => window.__sessao.field.list().length === 3);

  // O cliente move a mãe com o dedo e o terapeuta vê
  const mae = (await objects(guest)).find((o) => o.label === 'Mãe');
  await guest.waitForTimeout(600);
  const p = await at(guest, mae.id);
  await guest.mouse.move(p.x, p.y);
  await guest.mouse.down();
  await guest.mouse.move(p.x + 50, p.y + 25, { steps: 8 });
  await guest.mouse.up();
  await until(host, ([id, x]) => Math.abs(window.__sessao.field.get(id).x - x) > 0.3, [mae.id, mae.x]);
  await guest.waitForTimeout(500);
  assert.deepEqual(await objects(host), await objects(guest));
  await shot(guest, 'painel-telemovel');

  // Rodar pelo punho, no telemóvel. Ao escolher a figura, o painel abre e o campo encolhe: espera que pare.
  for (let last, calm = 0, i = 0; calm < 4 && i < 60; i++) {
    const { x, y } = await at(guest, mae.id);
    const now = `${Math.round(x)},${Math.round(y)}`;
    calm = now === last ? calm + 1 : 0;
    last = now;
    await guest.waitForTimeout(200);
  }
  const before = (await objects(guest)).find((o) => o.id === mae.id);
  const grip = await guest.evaluate((id) => {
    const f = window.__sessao.field;
    const o = f.get(id);
    f.upsert({ ...o, id: '_medida', label: '', field: 0, x: o.x + Math.sin(o.a) * 1.02, z: o.z + Math.cos(o.a) * 1.02 });
    const at = f.screenPosition('_medida', 0.13);
    f.remove('_medida');
    return at;
  }, mae.id);
  await guest.mouse.move(grip.x, grip.y);
  await guest.mouse.down();
  await guest.mouse.move(grip.x - 60, grip.y + 50, { steps: 6 });
  await guest.mouse.up();
  await until(host, ([id, a]) => Math.abs(window.__sessao.field.get(id).a - a) > 0.3, [mae.id, before.a]);
  const after = (await objects(guest)).find((o) => o.id === mae.id);
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) < 0.01, 'rodar não desloca');

  // Postura, campo e cor
  await guest.click('[data-pose=deitado]');
  await guest.click('[aria-label="Azul"]');
  await guest.locator('#fieldSize').fill('100');
  await until(host, (id) => { const o = window.__sessao.field.get(id); return o.pose === 'deitado' && o.color === '#3d74a8' && o.field === 1; }, mae.id);
  await shot(host, 'campo-computador');
  await guest.click('[data-pose=pe]');

  // Só o terapeuta recebe sugestões, que acompanham o campo
  await host.click('#hintsOpen');
  await host.waitForSelector('#hintList article');
  assert.match(await host.innerText('#hintList'), /Mãe/);
  assert.equal(await guest.isVisible('#hintsOpen'), false);
  assert.equal((await guest.textContent('#hintList')).trim(), '');
  assert.match(await guest.textContent('#heading'), /^(N|S|E|O|NE|NO|SE|SO)$/);

  // Vista de cima, a partir do representante e conversa
  await guest.click('#lookFrom');
  await shot(guest, 'olhar-telemovel');
  await guest.click('#lookBack');
  await guest.click('#deselect');
  await shot(guest, 'campo-telemovel');
  await guest.click('#top');
  await shot(guest, 'cima-telemovel');
  await guest.click('#talk');
  await shot(guest, 'conversa-telemovel');
  await guest.click('#talk');
  assert.deepEqual(errors, []);
});
