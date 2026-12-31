import test from 'node:test';
import assert from 'node:assert/strict';
import { startSession } from './apoio.js';

test('praticar sozinho: caso guiado e campo livre', { timeout: 110000 }, async (t) => {
  const { host, base, errors, shot, objects, until, put } = await startSession(t, { alone: true });
  const sockets = [];
  host.on('websocket', (ws) => sockets.push(ws.url()));
  const pick = async (label, shown = label) => {
    const at = await host.evaluate((l) => {
      const f = window.__sessao.field;
      return f.screenPosition(f.list().find((o) => o.label === l).id, 0.6);
    }, label);
    await host.mouse.click(at.x, at.y);
    await host.waitForSelector('#panel:not([hidden])');
    assert.equal(await host.inputValue('#label'), shown);
  };

  await host.goto(`${base}/painel`);
  await host.click('nav >> text=Praticar');
  await host.click('.doors >> text=Praticar');
  await host.waitForSelector('text=Costas com costas');
  await shot(host, 'praticar-computador');
  await host.click('text=Costas com costas');

  // Sem cliente nem chamada, e sem dar a resposta
  await host.waitForSelector('#caseBox >> text=Que dinâmica lhe parece estar aqui?');
  for (const id of ['#videos', '#inviteDialog', '.dock [data-media=audio]']) assert.equal(await host.isVisible(id), false, id);
  assert.equal(await host.isDisabled('#tabNow'), true);
  assert.equal((await objects(host)).length, 2);
  await host.click('.option >> text=Dão força um ao outro');
  await host.waitForSelector('.hint >> text=As costas podem dar apoio');
  await shot(host, 'caso-computador');
  await host.click('.option >> text=O casal não se vê');
  await host.waitForSelector('text=É essa a leitura proposta.');
  assert.equal(await host.isDisabled('#tabNow'), false);
  assert.equal(await host.locator('.goals .done').count(), 0);

  // Virar os dois um para o outro muda o que dizem
  for (const [label, shown] of [['Cliente', 'Tiago'], ['Companheiro']]) {
    await pick(label, shown);
    const before = await host.innerText('#voice');
    for (let i = 0; i < 12; i++) await host.click('#turnRight');
    if (label === 'Companheiro') assert.notEqual(await host.innerText('#voice'), before);
    await host.keyboard.press('Escape');
  }
  await until(host, () => document.querySelectorAll('.goals .done').length === 2);
  assert.match(await host.innerText('.voices'), /O companheiro olha para mim/);
  await shot(host, 'caso-feito-computador');

  await host.click('#more');
  assert.equal(await host.isVisible('#invite'), false);
  await host.click('#restart');
  await until(host, () => document.querySelectorAll('.goals .done').length === 0);
  await host.fill('#reflection', 'Tive pressa.');
  await host.click('text=Concluir a prática');
  await host.waitForSelector('text=/Praticado a/');
  await host.click('text=A sua nota');
  await host.waitForSelector('text=Tive pressa.');

  // Campo livre: coloca-se o que se quiser e o estudo fica guardado
  await host.click('.menu >> text=Praticar');
  await host.click('#free');
  await host.waitForSelector('#caseBox >> text=O campo ainda está vazio');
  await put(host, 'Mãe', 480, 400, 90, 0);
  await host.keyboard.press('Escape');
  await put(host, 'Pai', 800, 400, -90, 0);
  await host.keyboard.press('Escape');
  await put(host, 'Cliente', 640, 400, 0, 90);
  await host.keyboard.press('Escape');
  await host.waitForSelector('#caseBox >> text=Cliente está entre Mãe e Pai');
  await host.fill('#studyName', 'Entre os dois');
  await host.fill('#reflection', 'O corpo encolhe.');
  await shot(host, 'livre-computador');
  await host.click('text=Fechar o estudo');
  await host.waitForSelector('#studies >> text=Entre os dois');

  await host.setViewportSize({ width: 412, height: 860 });
  await shot(host, 'praticar-telemovel');
  await host.click('#studies >> text=Entre os dois');
  await host.waitForSelector('#caseBox >> text=Cliente está entre Mãe e Pai');
  assert.equal((await objects(host)).length, 3);
  assert.equal(await host.inputValue('#reflection'), 'O corpo encolhe.');
  await shot(host, 'livre-telemovel');
  await pick('Mãe');
  await shot(host, 'voz-telemovel');
  await host.click('#deselect');
  await host.click('#hintsOpen');
  await host.click('text=Fechar o estudo');
  await host.click('#studies >> text=Apagar');
  await host.click('text=Apagar mesmo?');
  await until(host, () => !document.querySelector('#studies li'));
  await host.click('.menu >> text=Casos');
  await host.click('text=O luto da avó');
  await host.waitForSelector('#caseBox >> text=Que dinâmica');
  await shot(host, 'caso-telemovel');

  assert.deepEqual(sockets, [], 'praticar não usa o servidor');
  assert.equal(await host.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('constelacao:')).length), 1, 'não cria sessões no painel');
  assert.deepEqual(errors, []);
});
