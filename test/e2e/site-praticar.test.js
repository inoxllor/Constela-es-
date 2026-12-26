// A versão do GitHub Pages: ficheiros simples, numa subpasta, sem servidor da aplicação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPages } from './apoio-pages.js';

test('praticar no GitHub Pages, no telemóvel', { timeout: 100000 }, async (t) => {
  const { site, page, shot, clean } = await openPages(t);

  // Abre sem código de entrada e o tutorial reconhece os passos
  await page.goto(site);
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
  await page.tap('text=Voltar à prática');
  await page.tap('text=Costas com costas');
  await page.tap('.option >> text=O casal não se vê');
  await page.waitForSelector('text=É essa a leitura proposta.');
  for (const id of ['#videos', '#lobby', '.dock [data-media=audio]', '.dock [data-media=video]']) assert.equal(await page.isVisible(id), false, id);
  await shot('github-caso');
  await page.tap('text=Concluir a prática');
  await page.waitForSelector('text=/Praticado a/');
  assert.equal(page.url(), site);

  await page.tap('#free');
  await page.waitForSelector('#caseBox >> text=O campo ainda está vazio');
  await page.tap('#add');
  await page.tap('#presets button:text-is("Mãe")');
  await page.tap('#field', { position: { x: 200, y: 300 } });
  await page.waitForFunction(() => window.__sessao.field.list().length === 1);
  await page.tap('#deselect');
  await page.tap('#more');
  await page.tap('#leavePractice');
  await page.waitForSelector('#studies >> text=1 representante');
  await shot('github-inicio');

  await page.tap('text=Frases e soluções');
  await page.waitForSelector('#base >> text=Filho entre os pais');
  await page.tap('text=Voltar à prática');
  await page.waitForSelector('#studies li');

  // Um endereço de sessão real não tem para onde ir aqui
  await page.goto(`${site}sessao.html#abc.t.def`);
  await page.waitForURL(site);
  clean();
});
