// Casos com várias leituras, casos para parar, modo silencioso e estudo comentado, no telemóvel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openPages } from './apoio-pages.js';

test('ler, parar, silenciar e comentar', { timeout: 200000 }, async (t) => {
  const { site, page, shot, clean } = await openPages(t);
  const box = (text) => page.waitForSelector(`#caseBox >> text=${text}`);
  const list = () => page.evaluate(() => window.__sessao.field.list());

  await page.goto(`${site}casos.html`);
  await shot('praticar-casos');
  await page.click('text=Duas famílias, uma vida');
  await box('Este caso não tem uma resposta certa');
  await page.click('.option >> text=Joana protege a mãe adotiva');
  await box('É uma leitura possível.');
  assert.equal(await page.locator('#caseBox .reading').count(), 2);
  await shot('caso-leituras');
  assert.equal((await list()).find((o) => o.label === 'Cliente').color, '#d79b2b', 'o cliente é amarelo');

  await page.goto(`${site}casos.html`);
  await page.click('text=O pedido de Rita');
  await page.click('.option >> text=Coloco o casal');
  await page.waitForSelector('.hint >> text=divide com Rita');
  await shot('caso-parar');
  await page.click('.option >> text=Não constelo');
  await box('800 202 148');
  await page.fill('#reflection', 'Ter os números à mão.');
  await page.click('text=Concluir a prática');
  await page.waitForSelector('text=/Praticado a/');

  // O trauma aparece a meio, quando o movimento é feito
  await page.click('text=O olhar que se apaga');
  await box('Cliente vira-se para o medo');
  await page.click('#hintsClose');
  await page.waitForSelector('#caseBox', { state: 'hidden' });
  const id = (await list()).find((o) => o.label === 'Cliente').id;
  await page.evaluate((i) => window.__sessao.field.select(i), id);
  // O painel volta a abrir sozinho assim que ela fica de frente para o medo.
  for (let i = 0; i < 24 && await page.isHidden('#caseBox'); i++) {
    await page.click('#turnRight', { timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(500); // as vozes esperam que o movimento assente
  }
  await box('Filipa calou-se');
  const top = await page.evaluate(() => document.querySelector('#caseBox .option:not([disabled])').getBoundingClientRect().top);
  assert.ok(top < 839, `a pergunta fica à vista quando o caso para (${top})`);
  await shot('caso-meio');
  await page.click('.option >> text=Paro o trabalho');
  await box('É o caminho mais seguro.');

  // Modo silencioso num campo livre com objetivo e opções
  await page.goto(site);
  await page.click('#free');
  await page.waitForFunction(() => window.__sessao?.field && !document.getElementById('session').hidden);
  await page.click('#hintsClose');
  await page.click('#more');
  await page.click('label:has(#quiet)');
  await shot('menu-pratica');
  await page.click('#more');
  for (const [name, x, y] of [['Cliente (mulher)', 200, 420], ['Opção A', 110, 330], ['Opção B', 300, 330]]) {
    await page.click('#add');
    if (name === 'Opção A') { await page.locator('text=Escolhas e objetivos').scrollIntoViewIfNeeded(); await shot('colocar-escolhas'); }
    await page.click(`#presets button:text-is("${name}")`);
    await page.mouse.click(x, y);
    await page.keyboard.press('Escape');
  }
  await page.waitForFunction(() => window.__sessao.field.list().length === 3);
  await shot('campo-escolha');
  await page.click('#hintsOpen');
  await box('Observe em silêncio');
  await page.waitForSelector('#caseBox >> text=Cliente entre Opção A e Opção B', { timeout: 15000 });
  await page.click('#tabNow');
  await page.waitForSelector('#hintAsk:not([hidden])');
  assert.equal(await page.isVisible('#hintList'), false);
  await page.click('#hintShow');
  await page.waitForSelector('#hintList >> text=Cliente entre Opção A e Opção B');
  await page.click('#hintsClose');

  // Imagem inicial, estudo exportado, comentado por outra pessoa e devolvido
  await page.click('#more');
  await page.click('#compare');
  await page.click('#markFirst');
  await shot('comparar-telemovel');
  await page.click('#compareDialog >> text=Fechar');
  await page.click('#more');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#exportStudy')]);
  const path = await file.path();
  const data = JSON.parse(await readFile(path, 'utf8'));
  assert.equal(data.inicial.length, 3);
  const buffer = Buffer.from(JSON.stringify({ ...data, comentario: 'Boa pergunta sobre o preço de cada opção.' }));
  await page.goto(site);
  await page.setInputFiles('#studyFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.waitForSelector('#studyNote >> text=não é um estudo');
  await page.setInputFiles('#studyFile', { name: 'estudo.json', mimeType: 'application/json', buffer });
  await page.waitForFunction(() => document.getElementById('comment')?.value.startsWith('Boa pergunta'));
  assert.equal((await list()).length, 3);

  // Páginas novas do curso
  for (const [hash, text] of [['e1', 'Módulo opcional 1'], ['e2', 'Módulo opcional 2'], ['pratica', 'Os três estudos'], ['fichas/avaliacao', 'Com segurança'], ['m7b/4', 'Trauma: quando alguém se desliga']]) {
    await page.goto(`${site}curso.html#${hash}`);
    await page.waitForSelector(`#course >> text=${text} >> visible=true`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), hash);
    await shot(`curso-${hash.replace('/', '-')}`);
  }
  await page.goto(`${site}curso.html#e2/quiz`);
  await page.waitForSelector('text=Pergunta 1 de 10');
  clean();
});
