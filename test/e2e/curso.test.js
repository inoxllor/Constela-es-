// O curso no GitHub Pages: módulo, quiz, teste final guardado a meio e resultado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPages, PHONE } from './apoio-pages.js';
import { ORDER } from '../../public/js/curso-progresso.js';
import { question } from '../../public/js/curso-prova.js';

const DESKTOP = { viewport: { width: 1280, height: 800 } };
for (const [device, options] of [['telemovel', PHONE], ['computador', DESKTOP]]) {
  test(`fazer o curso, ${device}`, { timeout: 100000 }, async (t) => {
    const { site, page, shot, clean } = await openPages(t, options);
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a página sai do ecrã');
    const heading = (text) => page.waitForSelector(`h1:text-is("${text}")`);

    await page.goto(site);
    await page.click('.doors >> text=Aprender');
    await heading('Curso de introdução às constelações familiares');
    assert.equal(await page.locator('ol.modules li').count(), 11);
    assert.equal(await page.title(), 'Curso de introdução às constelações familiares');
    await fits();
    await shot(`curso-inicio-${device}`);
    await page.click('.hero >> text=Ver o movimento');
    await page.waitForSelector('.hero >> text=Marta vira-se');
    await shot(`curso-inicio-movido-${device}`);
    await page.click('text=Começar o curso');
    await heading('Origens e contexto');
    await page.click('.subnav >> text=Módulos');
    await page.waitForSelector('text=Continuar no módulo 1');
    for (const [i, id] of ORDER.entries()) {
      await page.goto(`${site}curso.html#${id}`);
      await page.waitForSelector(`text=Módulo ${i + 1} de 11`);
      await fits();
      assert.doesNotMatch(await page.innerText('main'), /\*|undefined|\[object/);
    }
    await page.goto(`${site}curso.html#m3`);
    await heading('As ordens do amor');
    await shot(`curso-modulo-${device}`);

    // Índice, exemplos junto da secção que ilustram e figuras em movimento
    if (device === 'telemovel') await page.click('.contents summary');
    await page.click('.contents >> text=Exemplo: A tia Lurdes');
    await page.waitForFunction(() => document.activeElement.textContent === 'A tia Lurdes');
    assert.equal(await page.locator('.example svg[role=img]').count(), 5);
    await shot(`curso-exemplos-${device}`);
    const card = page.locator('.example', { hasText: 'A tia Lurdes' });
    assert.equal(await card.locator('.frames .focus').count(), 3, 'a cliente tem contorno duplo em cada imagem');
    assert.deepEqual(await card.locator('.legend li').allInnerTexts(), ['Cliente', 'Mulher', 'Homem']);
    const spot = () => card.locator('.stage .name', { hasText: 'Lurdes' }).getAttribute('x');
    assert.equal(await card.locator('.frames figure:visible').count(), 1, 'só a imagem de partida antes de pensar');
    await shot(`curso-pensar-${device}`);
    await card.locator('text=Ver o movimento').click();
    await card.locator('.stage >> text=A tia entra, longe').waitFor();
    assert.ok(await card.locator('.stage svg').evaluate((s) => { const r = s.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'o campo ficou fora do ecrã');
    await card.locator('text=Avançar').click();
    await card.locator('.stage >> text=A mãe vê a irmã').waitFor();
    for (let i = 0; i < 50 && await spot() !== '-2.6'; i++) await page.waitForTimeout(100);
    assert.equal(await spot(), '-2.6');
    await shot(`curso-movimento-${device}`);
    await fits();
    await card.locator('text=Recuar').click();
    await card.locator('.stage >> text=A tia entra, longe').waitFor();
    await card.locator('text=Ver todas').click();
    assert.equal(await card.locator('.frames:visible').count(), 1);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForFunction(() => document.querySelector('.reading-bar').style.transform === 'scaleX(1)');
    // Termo explicado na lição, notas guardadas e no resumo, exercício com volta à lição
    await page.goto(`${site}curso.html#m4`);
    await page.click('.gloss >> nth=0');
    await page.waitForSelector('.gloss-box:popover-open');
    await shot(`curso-termo-${device}`);
    await page.keyboard.press('Escape');
    await page.fill('#note', 'A minha avó Rosa');
    await page.click('a[href*="pratica.p"] >> nth=0');
    await page.click('#courseBack');
    await page.waitForFunction(() => document.activeElement.textContent === 'Praticar no campo');
    assert.equal(await page.inputValue('#note'), 'A minha avó Rosa');
    await page.click('a:has-text("Resumo do módulo")');
    await page.waitForSelector('.own-note:has-text("A minha avó Rosa")');
    await page.goto(`${site}curso.html#glossario`);
    await heading('Glossário');
    await shot(`curso-glossario-${device}`);
    await page.fill('#procura', 'consciencia');
    await page.waitForSelector('.term:visible >> text=Boa e má consciência');
    assert.ok(await page.locator('.term:visible').count() < 5);
    await fits();
    await page.goto(`${site}curso.html#fichas`);
    await heading('Fichas para imprimir');
    const list = await page.locator('.sheets a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    assert.equal(list.length, 21);
    for (const href of list) {
      await page.goto(`${site}curso.html${href}`);
      await page.waitForSelector('main.sheet >> text=Imprimir');
      await fits();
      const pdf = await page.pdf({ preferCSSPageSize: true });
      assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length, 1, `${href} não cabe numa folha`);
    }
    await page.goto(`${site}curso.html#m3`);
    await heading('As ordens do amor');

    // Quiz: uma errada e nove certas
    await page.click('text=Fazer o quiz');
    for (let i = 0; i < 10; i++) {
      await page.waitForSelector(`text=Pergunta ${i + 1} de 10`);
      assert.ok(await page.isDisabled('.actions >> text=Escolha uma resposta'));
      await page.check(`.choice input[value="${i ? 0 : 2}"]`);
      await page.click('.actions >> text=Responder');
      await page.waitForSelector(i ? '.feedback >> text=Certo.' : '.feedback >> text=A resposta certa é');
      if (!i) await shot(`curso-quiz-${device}`);
      if (i === 4) {
        await page.reload();
        await page.waitForSelector('text=Pergunta 6 de 10');
        continue;
      }
      await page.click(`.actions >> text=${i < 9 ? 'Pergunta seguinte' : 'Ver o resultado'}`);
    }
    await page.waitForSelector('text=9 em 10');
    await page.click('text=Rever a resposta errada');
    assert.equal(await page.locator('.review li:visible').count(), 1);
    await shot(`curso-fim-quiz-${device}`);
    await page.click('text=Módulos');
    await page.waitForSelector('.modules >> text=Melhor quiz: 9 em 10');

    // Teste: 40 certas, 9 erradas, 1 em branco, com a página recarregada a meio
    await page.click('text=Ir para o teste final');
    await page.click('text=Começar o teste');
    const seen = new Set();
    for (let i = 0; i < 50; i++) {
      await page.waitForSelector(`text=Pergunta ${i + 1} de 50.`);
      seen.add(await page.innerText('.choices legend'));
      if (i === 20) {
        await page.reload();
        await page.waitForSelector('text=Pergunta 21 de 50. Respondidas: 20.');
        await shot(`curso-teste-${device}`);
      }
      if (i < 49) {
        await page.check(`.choice input[value="${i < 40 ? 0 : 1}"]`);
        await page.click('.actions >> text=Seguinte');
      }
    }
    assert.equal(seen.size, 50);
    await page.click('text=Ver todas as perguntas');
    assert.equal(await page.locator('.jump .answered').count(), 49);
    await fits();
    await page.click('text=Entregar o teste');
    await page.click('text=Falta 1 resposta. Entregar mesmo assim?');
    await heading('Passou no teste final');
    await page.waitForSelector('text=40 em 50');
    assert.equal(await page.locator('.review li').count(), 10);
    await fits();
    await shot(`curso-resultado-${device}`);

    // Repetir: o sorteio traz perguntas que ainda não saíram
    await page.click('text=Fazer outro teste');
    await page.waitForSelector('text=Resultados anteriores');
    await page.click('text=Começar o teste');
    const next = await page.evaluate(() => JSON.parse(localStorage.getItem('curso')).exam.items.map((x) => x.id));
    assert.equal(next.filter((id) => seen.has(question(id).text)).length, 0);
    clean();
  });
}
