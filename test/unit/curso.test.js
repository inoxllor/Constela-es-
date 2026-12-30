import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../../public/js/casos.js';
import { ALL, EXTRAS, MODULES } from '../../public/js/curso-modulos.js';
import { BANK, drawExam, drawQuiz, EXAM_SIZE, grade, question, QUIZ_SIZE, validPaper } from '../../public/js/curso-prova.js';
import { lessonById } from '../../public/js/licoes.js';
import FICHAS from '../../public/js/curso-fichas.js';
import TERMS from '../../public/js/curso-glossario.js';
import { describe, readFrame } from '../../public/js/curso-imagem.js';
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
  const kinds = ['list', 'steps', 'avoid', 'say', 'hear', 'care'];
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
