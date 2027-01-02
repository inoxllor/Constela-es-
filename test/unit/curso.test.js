import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../../public/js/casos.js';
import { ALL, EXTRAS, MODULES } from '../../public/js/curso-modulos.js';
import { PROGRAMME } from '../../public/js/curso-certificado.js';
import { BANK, bestPass, drawExam, drawQuiz, drawReview, dueReview, EXAM_SIZE, grade, mark, question, QUIZ_SIZE, topicsOf, validPaper } from '../../public/js/curso-prova.js';
import { THEMES } from '../../public/js/casos.js';
import KEYS from '../../public/js/curso-destaques.js';
import { LISTENING } from '../../public/js/curso-escuta-frases.js';
import { nextStep, PATH, stepsOf } from '../../public/js/curso-percurso.js';
import { merge, noteReview, noteWrong, read, save } from '../../public/js/curso-progresso.js';
import { TOPICS } from '../../public/js/curso-temas.js';
import { lessonById } from '../../public/js/licoes.js';
import FICHAS from '../../public/js/curso-fichas.js';
import TERMS from '../../public/js/curso-glossario.js';
import { describe, readFrame } from '../../public/js/curso-imagem.js';
import { ASKED, STUDIES } from '../../public/js/curso-estudos.js';
import { minutes } from '../../public/js/curso-licao.js';
import { between, turn } from '../../public/js/curso-movimento.js';
import { split } from '../../public/js/curso-termos.js';
import { FIELD_RADIUS } from '../../public/js/shared.js';

const ids = (items) => items.map((x) => x.id);

test('base de perguntas: quatro respostas diferentes e uma explicação', () => {
  assert.equal(new Set(BANK.map((q) => q.text)).size, BANK.length, 'perguntas repetidas');
  for (const m of ALL) {
    assert.ok(m.questions.length >= 2 * QUIZ_SIZE, m.id);
    for (const q of m.questions) assert.ok(q.length === 6 && q.every((t) => typeof t === 'string' && t) && new Set(q.slice(1, 5)).size === 4, q[0]);
    for (const id of m.practice) assert.ok(lessonById(id) ?? CASES.find((c) => c.id === id), `${m.id}: ${id}`);
  }
});

test('a resposta certa não se adivinha por ser a mais comprida', () => {
  const longest = BANK.filter((q) => q.options.slice(1).every((o) => o.length < q.options[0].length));
  assert.ok(longest.length / BANK.length < 0.35, `${longest.length} em ${BANK.length}`);
});

test('teste final: 50 perguntas diferentes, quatro ou cinco por módulo, com sorteio próprio', () => {
  const [a, b] = [drawExam(), drawExam()];
  for (const exam of [a, b]) {
    assert.equal(new Set(ids(exam)).size, EXAM_SIZE);
    assert.ok(validPaper(exam));
    assert.equal(exam.length, EXAM_SIZE);
    for (const m of MODULES) assert.ok([4, 5].includes(exam.filter((x) => question(x.id).module === m.id).length), m.id);
  }
  assert.ok(![...a, ...b].some((x) => EXTRAS.some((m) => m.id === question(x.id).module)), 'os opcionais não saem no teste');
  assert.notDeepEqual(ids(a), ids(b));
  assert.ok(ids(a).filter((id) => ids(b).includes(id)).length < 30, 'dois testes quase iguais');
});

test('o módulo dividido em dois não baralha o que já estava guardado', async () => {
  assert.equal(new Set(ids(BANK)).size, BANK.length, 'nomes de perguntas repetidos');
  assert.equal(question('m7-17').module, 'm7b');
  assert.match(question('m7-17').text, /já não quer viver/);
  assert.match(question('m7-20').text, /ficar mais em silêncio/);
  globalThis.localStorage = { getItem: () => JSON.stringify({ quiz: { m7: { best: 8, total: 10, tries: 1 } }, audio: { m1: 5, m7: 90 }, notes: { m7: 'nota' } }), setItem() {} };
  const { ORDER, read } = await import('../../public/js/curso-progresso.js?antigo');
  const saved = read();
  delete globalThis.localStorage;
  assert.deepEqual([saved.quiz.m7b.best, saved.quiz.m7.best, saved.audio, saved.notes.m7], [8, 8, { m1: 5 }, 'nota']);
  assert.deepEqual(ORDER, MODULES.map((m) => m.id));
});

test('ao repetir, saem primeiro as perguntas ainda não vistas', () => {
  const first = drawQuiz('m1');
  assert.equal(first.length, QUIZ_SIZE);
  const second = drawQuiz('m1', Object.fromEntries(ids(first).map((id) => [id, 1])));
  assert.deepEqual(ids(second).filter((id) => ids(first).includes(id)), []);
});

test('correção: 35 em 50 passa, 34 não, e em branco conta como errada', () => {
  const exam = drawExam();
  const answers = (right) => exam.map((_, i) => (i < right ? 0 : 1));
  assert.ok(grade(exam, answers(35)).pass);
  const r = grade(exam, answers(34));
  assert.ok(!r.pass && r.right === 34 && r.wrong.length === 16);
  assert.equal(grade(exam, []).right, 0);
  assert.equal(Object.values(r.byModule).reduce((n, m) => n + m.right, 0), 34);
});

test('uma prova guardada estragada é recusada', () => {
  assert.ok(!validPaper(null) && !validPaper([]) && !validPaper([{ id: 'm1-999', order: [0, 1, 2, 3] }]) && !validPaper([{ id: 'm1-0', order: [0, 0, 1, 2] }]));
});

test('exemplos: cada olhar tem destino e as figuras não se sobrepõem', () => {
  for (const m of ALL) {
    assert.ok(m.examples.length >= 2, m.id);
    assert.ok(m.sheet.keep.length && m.sheet.ask.length && m.sheet.care && m.sheet.task, m.id);
    for (const x of m.examples) for (const [title, people, text] of x.frames) {
      assert.ok(x.clients.length && x.clients.every((c) => people.some(([label]) => label === c)), `${title}: falta o cliente`);
      assert.ok(title && text, x.title);
      const list = readFrame(people);
      for (const [i, a] of list.entries()) {
        assert.ok(Math.hypot(a.x, a.z) <= FIELD_RADIUS, `${title}: ${a.label} fora do campo`);
        for (const b of list.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.75, `${title}: ${a.label} e ${b.label}`);
      }
    }
  }
  assert.equal(describe([['Mãe', 'mulher', 0, 0, 'Rui'], ['Rui', 'homem', 1, 0, 90], ['Avô', 'homem', 2, 0, 0, 'deitado']], ['Rui']),
    'Campo visto de cima. Mãe olha para Rui; Rui (cliente) olha para a direita; Avô, no chão.');
  assert.throws(() => readFrame([['Mãe', 'mulher', 0, 0, 'Ninguém']]));
});

test('cada exemplo aparece numa secção e cada módulo tem capa e tempo de leitura', () => {
  const kinds = ['list', 'steps', 'avoid', 'say', 'hear', 'care', 'study'];
  for (const m of ALL) {
    const titles = m.sections.map(([title]) => title);
    assert.equal(new Set(titles).size, titles.length, m.id);
    for (const x of m.examples) assert.ok(titles.includes(x.after), `${x.title}: ${x.after}`);
    assert.ok(m.examples[m.cover[0]].frames[m.cover[1]], `${m.id}: capa`);
    assert.ok(minutes(m) >= 3 && minutes(m) <= 20, `${m.id}: ${minutes(m)} min`);
    for (const [title, blocks] of m.sections) for (const b of blocks) {
      if (b.hear) assert.ok(b.hear.length === 4 && b.hear.slice(1).every(([t, why]) => t && why) && b.hear.slice(1).filter(([, , right]) => right).length === 1, b.hear[0]);
      assert.ok(typeof b === 'string' || (Object.keys(b).length === 1 && kinds.includes(Object.keys(b)[0])), `${m.id}: ${title}`);
    }
  }
});

test('quem fala de um estudo mostra a referência a seguir', () => {
  const speaks = (b) => typeof b === 'string' && /\bestudos?,|ensaio aleatorizado|Os estudos sobre o método/i.test(b);
  let found = 0;
  const groups = [...ALL.flatMap((m) => m.sections), ...FICHAS.flatMap((f) => f.parts)];
  for (const [title, blocks] of groups) for (const [i, b] of blocks.entries()) {
    if (speaks(b)) { found += 1; assert.ok(STUDIES[blocks[i + 1]?.study], `${title}: falta a referência`); }
    if (b.study) assert.ok(STUDIES[b.study], `${title}: ${b.study}`);
  }
  assert.equal(found, 3);
  for (const s of Object.values(STUDIES)) assert.ok(/\(\d{4}\)/.test(s.text) && s.url.startsWith('https://') && s.open, s.text);
  // Uma pergunta que se refere a um estudo concreto também a mostra, e as posições não podem trocar.
  for (const q of BANK) if (/revisão de 2021|dessa revisão|nessa revisão|ensaio alemão|lista de espera\?|estudos animadores/i.test(`${q.text} ${q.options[0]}`)) assert.ok(STUDIES[ASKED[q.id]], q.text);
  for (const id of Object.keys(ASKED)) assert.match(`${question(id).text} ${question(id).options[0]}`, /revisão|ensaio|espera|estudos/);
});

test('movimento: roda pelo lado mais curto, e quem entra aparece no seu lugar', () => {
  assert.equal(turn(350, 10, 0.5), 360);
  assert.equal(turn(10, 350, 0.5), 0);
  const [a, b] = [readFrame([['Rui', 'homem', 0, 0, 0]]), readFrame([['Rui', 'homem', 2, 0, 0], ['Avô', 'homem', -2, 0, 'Rui']])];
  const [rui, avo] = between(a, b, 0.5);
  assert.ok(rui.x === 1 && rui.show === 1 && avo.x === -2 && avo.show === 0.5);
  for (const m of ALL) for (const x of m.examples) for (let i = 1; i < x.frames.length; i++) {
    const [from, to] = [readFrame(x.frames[i - 1][1]), readFrame(x.frames[i][1])];
    for (const p of between(from, to, 1).filter((q) => q.show)) {
      const end = to.find((q) => q.label === p.label);
      assert.ok(Math.hypot(p.x - end.x, p.z - end.z) < 1e-9 && Math.abs(Math.cos(((p.deg - end.deg) * Math.PI) / 180) - 1) < 1e-9, `${x.title}: ${p.label}`);
    }
  }
});

test('termos nas lições: cada um explica-se uma vez e o texto fica igual', () => {
  const seen = new Set();
  const parts = split('Um emaranhamento e outro emaranhamento, com âncoras.', seen);
  assert.equal(parts.map((p) => p.word ?? p).join(''), 'Um emaranhamento e outro emaranhamento, com âncoras.');
  assert.deepEqual([...seen], ['Emaranhamento', 'Âncora']);
  assert.deepEqual(split('desemaranhamento', new Set()), ['desemaranhamento']);
  for (const m of ALL) for (const x of m.examples) assert.ok(x.think.includes('?'), x.title);
});

test('glossário e fichas: sem repetidos e com módulos que existem', () => {
  for (const f of FICHAS) assert.ok(['Antes', 'Durante', 'Depois'].includes(f.when), f.id);
  assert.equal(new Set(TERMS.map(([t]) => t)).size, TERMS.length);
  for (const [term, text, id] of TERMS) assert.ok(text && ALL.some((m) => m.id === id), term);
  assert.equal(new Set([...FICHAS, ...ALL].map((f) => f.id)).size, FICHAS.length + ALL.length);
});

test('o texto publicado do áudio é o do guião', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const m of ALL.filter((m) => m.audio)) {
    const script = await readFile(new URL(`../../audio/${m.id}.txt`, import.meta.url), 'utf8');
    const spoken = script.split('\n').filter((l) => /^[AB]: /.test(l)).map((l) => l.slice(3));
    assert.equal((await readFile(new URL(`../../public/${m.audio.script}`, import.meta.url), 'utf8')).trim(), spoken.join('\n'));
  }
});

test('cada pergunta aponta para uma secção, e cada secção tem uma frase a reter', () => {
  for (const m of ALL) {
    assert.equal(TOPICS[m.id].length, m.questions.length, m.id);
    assert.ok(TOPICS[m.id].every((t) => Number.isInteger(t) && m.sections[t - 1]), m.id);
    assert.equal(KEYS[m.id].length, m.sections.length, m.id);
    assert.ok(KEYS[m.id].every((k) => k.length > 10 && k.length < 120), m.id);
  }
  const [[m, topic, n]] = topicsOf(['m1-0', 'm3-1', 'm3-2']);
  assert.deepEqual([m.id, topic, n], ['m3', 2, 2]);
});

test('revisão: a errada volta dois dias depois, e sai à terceira certa', () => {
  const day = 86400000;
  save({ review: {} });
  noteWrong(['m1-0', 'm1-1'], 0);
  assert.deepEqual(dueReview(read().review, 2 * day - 1), []);
  assert.equal(drawReview(dueReview(read().review, 2 * day)).length, 2);
  noteReview('m1-0', true, 2 * day);
  assert.deepEqual(read().review['m1-0'], { due: 9 * day, step: 1 });
  noteReview('m1-0', true, 9 * day);
  noteReview('m1-0', true, 30 * day);
  assert.deepEqual(Object.keys(read().review), ['m1-1']);
  noteReview('m1-1', false, 3 * day);
  assert.deepEqual(read().review['m1-1'], { due: 5 * day, step: 0 });
  assert.deepEqual(dueReview({ 'm1-999': { due: 0, step: 0 } }), [], 'uma pergunta que já não existe não conta');
  save({ review: {} });
});

test('percurso: cada módulo tem um exercício e um caso que existem', () => {
  assert.deepEqual(Object.keys(PATH), MODULES.map((m) => m.id));
  const none = MODULES.map((m) => stepsOf(m, false, {}));
  assert.equal(new Set(none.flat().slice().map((s) => s.name + s.id)).size, 33, 'passos repetidos');
  assert.ok(none.flat().every((s) => s.title && s.line && s.href && !s.done));
  assert.equal(nextStep(none).id, 'm1');
  const some = MODULES.map((m) => stepsOf(m, m.id === 'm1', { 'licao-campo': {} }));
  assert.equal(nextStep(some).id, 'triangulo');
  assert.equal(nextStep(some, 1).id, 'm2');
  assert.equal(nextStep([[{ done: true }]]), undefined);
});

test('escuta: sete frases por tema, com uma boa resposta que não está sempre no mesmo lugar', () => {
  assert.deepEqual(Object.keys(LISTENING), Object.keys(THEMES));
  const all = Object.values(LISTENING).flat();
  assert.equal(new Set(all.map(([said]) => said)).size, 42);
  for (const [theme, list] of Object.entries(LISTENING)) {
    assert.equal(list.length, 7, theme);
    for (const [said, ...answers] of list) {
      assert.ok(/^“.+”$/.test(said) && answers.length === 3 && answers.every(([t, why]) => t && why), said);
      assert.equal(answers.filter(([, , right]) => right).length, 1, said);
    }
    assert.equal(new Set(list.map(([, ...a]) => a.findIndex(([, , right]) => right))).size, 3, theme);
  }
});

test('juntar o progresso de dois aparelhos não perde nada e ignora o que não reconhece', () => {
  const own = { place: null, quiz: { m1: { best: 9, total: 10, tries: 1 } }, seenQuiz: { 'm1-0': 2 }, seenExam: {}, results: [{ at: 5, right: 40, total: 50 }], notes: { m1: 'aqui' }, audio: {}, review: { 'm1-2': { due: 9, step: 1 } }, heard: { 'pais-0': true } };
  const file = { parts: 2, place: 'm4', quiz: { m1: { best: 7, total: 10, tries: 3 }, m2: { best: 8, total: 10, tries: 1 }, m3: { best: 80, total: 10 }, '__proto__x': { best: 1, total: 1 } }, seenQuiz: { 'm1-0': 1, lixo: 4 }, results: [{ at: 5, right: 40, total: 50 }, { at: 3, right: 20, total: 50 }, 'x'],
    notes: { m1: 'lá', m2: 'nova', m3: 7 }, audio: { m2: 30 }, review: { 'm1-2': { due: 1, step: 0 }, 'm2-1': { due: 4, step: 99 } }, heard: { 'pais-0': false, 'casal-1': true } };
  const out = merge(own, file);
  assert.deepEqual(out, { place: 'm4', quiz: { m1: { best: 9, total: 10, tries: 3 }, m2: { best: 8, total: 10, tries: 1 } }, seenQuiz: { 'm1-0': 2 }, seenExam: {},
    results: [{ at: 3, right: 20, total: 50 }, { at: 5, right: 40, total: 50 }], notes: { m1: 'aqui\n\nlá', m2: 'nova' }, audio: { m2: 30 },
    review: { 'm1-2': { due: 9, step: 1 }, 'm2-1': { due: 4, step: 2 } }, heard: { 'pais-0': true, 'casal-1': true } });
  assert.deepEqual(merge(out, file), out, 'abrir o mesmo ficheiro duas vezes não muda nada');
  for (const bad of [null, [], 'x', { quiz: [], notes: null, results: {} }]) assert.deepEqual(merge(own, bad), own);
});

test('os vídeos apontam para módulos que existem', async () => {
  const { VIDEOS } = await import('../../public/js/curso-videos.js');
  const { ALL } = await import('../../public/js/curso-modulos.js');
  for (const [id, list] of Object.entries(VIDEOS)) {
    assert.ok(ALL.some((m) => m.id === id), id);
    for (const [video] of list) assert.match(video, /^[\w-]{11}$/);
  }
});

test('certificado: só com o teste final passado, com a melhor nota', () => {
  assert.equal(bestPass([]), undefined);
  assert.equal(bestPass([{ at: 1, right: 34, total: 50 }, { at: 2, right: 1, total: 1 }]), undefined);
  assert.equal(bestPass([{ at: 1, right: 35, total: 50 }, { at: 2, right: 42, total: 50 }, { at: 3, right: 42, total: 50 }, { at: 4, right: 20, total: 50 }]).at, 2);
  assert.deepEqual([35, 42, 50].map((right) => mark({ right, total: 50 })), ['14', '16,8', '20']);
  assert.deepEqual(Object.keys(PROGRAMME), MODULES.map((m) => m.id));
});
