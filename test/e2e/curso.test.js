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
    assert.match(await page.getAttribute('text=Ver os vídeos no YouTube', 'href'), /^https:\/\/www\.youtube\.com\/playlist\?list=/);
    if (process.env.SHOTS) await page.locator('text=Ver os vídeos no YouTube').scrollIntoViewIfNeeded();
    await shot(`curso-videos-${device}`);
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
    // Cada estudo citado tem a referência logo a seguir, com a ligação para o artigo
    await page.goto(`${site}curso.html#m10/5`);
    await page.waitForSelector('.study >> text=Family Process, 60(2), 409–423');
    assert.deepEqual(await page.locator('.study a').evaluateAll((list) => list.map((a) => new URL(a.href).host)), ['pure.rug.nl', 'pubmed.ncbi.nlm.nih.gov']);
    await fits();
    await shot(`curso-estudos-${device}`);
    await page.goto(`${site}curso.html#m3`);
    await heading('As ordens do amor');
    await shot(`curso-modulo-${device}`);
    assert.equal(await page.getAttribute('text=Ordens do amor: regra ou pergunta?', 'href'), 'https://www.youtube.com/watch?v=Zj_wUcLWOgE');
    if (process.env.SHOTS) await page.locator('.panel', { hasText: 'Ver em vídeo' }).scrollIntoViewIfNeeded();
    await shot(`curso-video-${device}`);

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

    // O percurso conta o quiz, e a pergunta errada volta dois dias depois
    await page.waitForSelector('.path >> text=1 de 33 passos feitos');
    await page.click('.subnav >> text=Rever');
    await page.waitForSelector('text=Hoje não há perguntas para rever. Há 1 na lista');
    await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('curso')); for (const r of Object.values(c.review)) r.due -= 2 * 86400000; localStorage.setItem('curso', JSON.stringify(c)); });
    await page.reload();
    await page.waitForSelector('text=Há 1 pergunta pronta para hoje');
    await shot(`curso-rever-${device}`);
    await fits();
    await page.click('text=Começar a revisão');
    await page.check('.choice input[value="0"]');
    await page.click('.actions >> text=Responder');
    await page.click('text=Ver o resultado');
    await page.waitForSelector('text=1 em 1');
    await page.click('.subnav >> text=Escuta');
    await heading('Treinar a escuta');
    assert.equal(await page.locator('.themes li').count(), 6);
    await page.click('.themes >> text=Pais e filhos');
    await page.waitForSelector('text=Boa resposta encontrada em 0 de 7');
    for (let i = 0; i < 7; i++) {
      const card = page.locator('.hear').nth(i);
      for (let k = 0; k < 3 && !await card.locator('.right').count(); k++) await card.locator('.choice').nth(k).click();
    }
    await page.waitForSelector('text=Boa resposta encontrada em 7 de 7');
    await shot(`curso-escuta-${device}`);
    await fits();
    await page.click('.subnav >> text=Módulos');
    await page.waitForSelector('.path >> text=2 de 33 passos feitos');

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
    await page.waitForSelector('.weak >> text=Temas mais fracos');
    await fits();
    await shot(`curso-resultado-${device}`);

    // Certificado: pede o nome, mostra a nota e cabe numa folha
    await page.evaluate(() => { window.print = () => { window.printed = true; }; });
    await page.click('text=Obter o certificado');
    await heading('O seu certificado');
    await page.click('text=Imprimir ou guardar em PDF');
    await page.waitForSelector('text=Escreva primeiro o nome.');
    assert.equal(await page.evaluate(() => window.printed), undefined);
    await page.fill('#certName', 'Inês Marques Teixeira');
    await page.click('text=Imprimir ou guardar em PDF');
    assert.equal(await page.evaluate(() => window.printed), true);
    assert.equal(await page.innerText('.cert-name'), 'Inês Marques Teixeira');
    await page.waitForSelector('.cert >> text=16 valores em 20');
    assert.equal(await page.locator('.cert-list li').count(), 11);
    await fits();
    await shot(`curso-certificado-${device}`);
    for (const name of ['Maria da Conceição de Vasconcelos e Albuquerque Bettencourt de Mendonça Figueira', 'Inês Marques Teixeira']) {
      await page.fill('#certName', name);
      const pdf = await page.pdf({ preferCSSPageSize: true, ...(process.env.SHOTS && { path: `${process.env.SHOTS}/certificado-${device}.pdf` }) });
      assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length, 1, 'o certificado não cabe numa folha');
    }
    await page.goBack();
    await heading('Teste final');
    await page.click('text=Ver o certificado');
    assert.equal(await page.inputValue('#certName'), 'Inês Marques Teixeira');
    await page.goBack();

    // Repetir: o sorteio traz perguntas que ainda não saíram
    await page.waitForSelector('text=Resultados anteriores');
    await page.click('text=Começar o teste');
    const next = await page.evaluate(() => JSON.parse(localStorage.getItem('curso')).exam.items.map((x) => x.id));
    assert.equal(next.filter((id) => seen.has(question(id).text)).length, 0);

    // Guardar o progresso e abri-lo noutro aparelho. A ligação do curso abre a parte recolhida.
    await page.goto(`${site}#progresso`);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#saveProgress')]);
    const path = await file.path();
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector('text=Experimentar o campo');
    await page.setInputFiles('#progressFile', { name: 'outro.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await page.waitForSelector('#progressNote >> text=não tem o progresso');
    await page.setInputFiles('#progressFile', path);
    await page.waitForSelector('#progressNote >> text=quizzes feitos, 1; notas do curso, 1');
    await fits();
    await shot(`progresso-${device}`);
    await page.goto(`${site}curso.html#m4`);
    assert.equal(await page.inputValue('#note'), 'A minha avó Rosa');
    clean();
  });
}
