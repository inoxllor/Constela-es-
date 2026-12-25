import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startSession } from './apoio.js';

test('sugestões, consulta da base e frases próprias', { timeout: 110000 }, async (t) => {
  const { host, base, errors, shot, put } = await startSession(t, { alone: true });
  await host.keyboard.press('Escape');
  await put(host, 'Mãe', 480, 400, 90, 0);
  await host.keyboard.press('Escape');
  await put(host, 'Pai', 800, 400, -90, 0);
  await host.keyboard.press('Escape');
  await put(host, 'Cliente', 640, 400, 0, 90);
  await host.keyboard.press('Escape');

  await host.click('#hintsOpen');
  await host.waitForSelector('#hintList >> text=Cliente está entre Mãe e Pai');
  await shot(host, 'sugestoes-computador');

  // Mudam com o campo
  await host.keyboard.press('Control+z');
  await host.waitForSelector('#hintList >> text=Cliente está entre', { state: 'detached' });
  await put(host, 'Cliente', 640, 400, 0, 90);
  await host.waitForSelector('#hintList >> text=Cliente está entre Mãe e Pai');
  await host.keyboard.press('Escape');

  // Consultar e acrescentar
  await host.click('#tabBase');
  await host.fill('#baseBox [type=search]', 'heranca');
  await host.waitForSelector('#baseBox >> text=Dinheiro, dívidas e heranças');
  assert.equal(await host.locator('#baseBox details').count(), 1);
  await host.click('#baseBox >> text=Acrescentar frase');
  await host.fill('#baseBox textarea', 'Podes sair do meio. Está tudo bem.');
  await host.selectOption('#baseBox form select', 'triangulo');
  await host.click('#baseBox >> text=Guardar frase');
  await host.waitForSelector('#baseBox >> text=Podes sair do meio');
  await host.setViewportSize({ width: 412, height: 860 });
  await shot(host, 'base-telemovel');
  await host.click('#tabNow');
  await host.waitForSelector('#hintList >> text=Podes sair do meio');
  await shot(host, 'sugestoes-telemovel');

  // Página de frases: editar, exportar, apagar e importar
  await host.goto(`${base}/frases`);
  await host.fill('[type=search]', 'sair do meio');
  await host.click('text=Editar');
  await host.fill('textarea', 'Podes descansar. <b>Está</b> tudo bem.');
  await host.click('text=Guardar frase');
  await host.waitForSelector('text=Podes descansar. <b>Está</b> tudo bem.');
  await shot(host, 'frases-telemovel');
  const [file] = await Promise.all([host.waitForEvent('download'), host.click('#export')]);
  assert.match(await readFile(await file.path(), 'utf8'), /Podes descansar/);
  await host.click('.own-actions >> text=Apagar');
  await host.click('text=Apagar mesmo?');
  assert.equal(await host.locator('text=Podes descansar').count(), 0);
  await host.setInputFiles('#file', await file.path());
  await host.waitForSelector('text=Foi importada 1 frase');
  assert.equal(await host.evaluate(() => JSON.parse(localStorage.frases).length), 1);
  assert.deepEqual(errors, []);
});
