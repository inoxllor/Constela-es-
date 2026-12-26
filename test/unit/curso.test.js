import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../../public/js/casos.js';
import { MODULES } from '../../public/js/curso-modulos.js';
import { BANK, drawExam, drawQuiz, EXAM_SIZE, grade, question, QUIZ_SIZE, validPaper } from '../../public/js/curso-prova.js';
import { lessonById } from '../../public/js/licoes.js';

const ids = (items) => items.map((x) => x.id);

test('base de perguntas: quatro respostas diferentes e uma explicação', () => {
  assert.equal(new Set(BANK.map((q) => q.text)).size, BANK.length, 'perguntas repetidas');
  for (const m of MODULES) {
    assert.ok(m.questions.length >= 2 * QUIZ_SIZE, m.id);
    for (const q of m.questions) assert.ok(q.length === 6 && q.every((t) => typeof t === 'string' && t) && new Set(q.slice(1, 5)).size === 4, q[0]);
    for (const id of m.practice) assert.ok(lessonById(id) ?? CASES.find((c) => c.id === id), `${m.id}: ${id}`);
  }
});

test('a resposta certa não se adivinha por ser a mais comprida', () => {
  const longest = BANK.filter((q) => q.options.slice(1).every((o) => o.length < q.options[0].length));
  assert.ok(longest.length / BANK.length < 0.35, `${longest.length} em ${BANK.length}`);
});

test('teste final: 50 perguntas diferentes, cinco por módulo, com sorteio próprio', () => {
  const [a, b] = [drawExam(), drawExam()];
  for (const exam of [a, b]) {
    assert.equal(new Set(ids(exam)).size, EXAM_SIZE);
    assert.ok(validPaper(exam));
    for (const m of MODULES) assert.equal(exam.filter((x) => question(x.id).module === m.id).length, EXAM_SIZE / MODULES.length);
  }
  assert.notDeepEqual(ids(a), ids(b));
  assert.ok(ids(a).filter((id) => ids(b).includes(id)).length < 30, 'dois testes quase iguais');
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
