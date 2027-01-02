// A versão do GitHub Pages: ficheiros simples, numa subpasta, sem servidor da aplicação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPages } from './apoio-pages.js';

test('praticar no GitHub Pages, no telemóvel', { timeout: 120000 }, async (t) => {
  const { site, page, shot, clean } = await openPages(t);

  // Abre sem código de entrada e o tutorial reconhece os passos
  await page.goto(site);
  // O campo da entrada anda sozinho e pode parar-se
  await page.waitForSelector('.hero-say >> text=Aparece a avó', { timeout: 12000 });
  await page.tap('text=Parar o movimento');
  await page.waitForSelector('text=Ver o movimento');
  await shot('tutorial-inicio');
  await page.tap('text=Conhecer o campo');
  await page.waitForSelector('#caseBox >> text=Passo 1 de 7');
  await shot('tutorial-passo');
  const add = async (label, x, y) => {
    await page.tap('#add');
    await page.tap(`#presets button:text-is("${label}")`);
    await page.tap('#field', { position: { x, y } });
    await page.tap('#deselect');
  };
  const nextStep = async (n) => {
    await page.waitForSelector(`#hintsOpen >> text=Passo ${n} feito`);
    await page.tap('#hintsOpen');
    await page.tap('text=Passo seguinte');
    await page.waitForSelector(`#caseBox >> text=Passo ${n + 1} de 7`);
  };
  await add('Cliente', 200, 400);
  await nextStep(1);
  await add('Mãe', 120, 460);
  await nextStep(2);
  await page.tap('text=Saltar este passo');
  await page.waitForSelector('#caseBox >> text=Passo 4 de 7');
  await page.goto(site);
  await page.tap('text=Ler o guia');
  await page.waitForSelector('text=Receber o cliente');
  assert.equal(await page.getByText('Autorizar').count(), 0, 'o guia da prática não fala de convites');
  await page.tap('.menu >> text=Casos');
  await page.tap('text=Costas com costas');
  await page.waitForFunction(() => window.__sessao?.field.list().length === 2);
  await page.evaluate(() => window.__sessao.field.select(window.__sessao.field.list().find((o) => o.label === 'Cliente').id));
  assert.equal(await page.inputValue('#label'), 'Tiago', 'a figura tem o nome do caso');
  await page.evaluate(() => window.__sessao.field.select(null));
  if (await page.isVisible('#hintsOpen')) await page.tap('#hintsOpen');
  await page.tap('.option >> text=O casal não se vê');
  await page.waitForSelector('text=É essa a leitura proposta.');
  for (const id of ['#videos', '#lobby', '.dock [data-media=audio]', '.dock [data-media=video]']) assert.equal(await page.isVisible(id), false, id);
  await shot('github-caso');
  await page.tap('text=Concluir a prática');
  await page.waitForSelector('text=/Praticado a/');
  assert.equal(page.url(), `${site}casos.html`);
  assert.match(await page.innerText('#count'), /22 casos\. Já praticou 1\./);
  await page.selectOption('#theme', { label: 'Casal' });
  assert.equal(await page.locator('#cases .case').count(), 3);
  await page.check('#todo');
  assert.equal(await page.locator('#cases .case').count(), 2);
  await page.selectOption('#level', { label: 'Avançado' });
  await page.reload();
  await page.waitForSelector('text=Não há casos com esta combinação');
  await page.tap('text=Mostrar todos os casos');
  assert.equal(await page.locator('#cases .case').count(), 22);
  await page.tap('.menu >> text=Início');
  await page.waitForSelector('#start >> text=Próximo caso: A filha que faz de ponte');

  // O campo livre é o primeiro dos caminhos e abre logo um estudo novo
  assert.equal(await page.locator('.doors strong').first().innerText(), 'Campo livre');
  await page.tap('.doors >> text=Campo livre');
  await page.waitForSelector('#caseBox >> text=O campo ainda está vazio');
  await page.tap('#add');
  await page.tap('#presets button:text-is("Mãe")');
  await page.tap('#field', { position: { x: 200, y: 300 } });
  await page.waitForFunction(() => window.__sessao.field.list().length === 1);
  await page.tap('#deselect');
  // Com o teclado, ao centro
  await page.tap('#add');
  await page.tap('#presets button:text-is("Pai")');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__sessao.field.list().length === 2);
  await page.tap('#deselect');
  // O código leva o campo para outro estudo
  await page.tap('#more');
  await shot('github-menu');
  await page.tap('#getCode');
  await page.waitForSelector('#codeDialog[open]');
  assert.equal(await page.isVisible('#codeShare'), false);
  await shot('github-codigo');
  const code = await page.inputValue('#codeValue');
  await page.tap('#codeDialog >> text=Fechar');
  await page.tap('#more');
  await page.tap('#clear');
  await page.waitForFunction(() => window.__sessao.field.list().length === 0);
  await page.tap('#more');
  await page.tap('#useCode');
  await page.fill('#useCodeValue', code);
  await page.tap('#useCodeForm >> text=Montar o campo');
  await page.waitForFunction(() => window.__sessao.field.list().length === 2);
  await page.goto(site);
  await page.tap('#useCode');
  await page.fill('#codeValue', 'errado');
  await page.tap('#codeForm >> text=Montar o campo');
  await page.waitForSelector('#codeNote >> text=não está completo');
  await shot('github-usar-codigo');
  await page.fill('#codeValue', code);
  await page.tap('#codeForm >> text=Montar o campo');
  await page.waitForSelector('#caseBox');
  await page.waitForFunction(() => window.__sessao?.field.list().map((o) => o.label).sort().join() === 'Mãe,Pai');
  await page.tap('#hintsClose');
  await page.tap('#more');
  await page.tap('#leavePractice');
  await page.waitForSelector('#studies >> text=2 representantes');
  await shot('github-inicio');

  await page.waitForSelector('#start >> text=Estudo: sem nome');
  await page.tap('.menu >> text=Frases');
  await page.waitForSelector('#base >> text=Filho entre os pais');
  assert.equal(await page.innerText('.menu [aria-current]'), 'Frases');
  await page.tap('.menu >> text=Início');
  await page.waitForSelector('#studies li');

  // Um endereço de sessão real não tem para onde ir aqui
  await page.goto(`${site}sessao.html#abc.t.def`);
  await page.waitForURL(site);
  clean();
});
