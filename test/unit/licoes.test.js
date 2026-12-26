import test from 'node:test';
import assert from 'node:assert/strict';
import { startObjects } from '../../public/js/casos.js';
import { lessonById, LESSONS } from '../../public/js/licoes.js';

const put = (people) => startObjects({ people });
const same = (list, change) => list.map((o, i) => (i ? o : { ...o, ...change }));

test('conhecer o campo: cada passo só fica feito com o gesto certo', () => {
  const steps = lessonById('licao-campo').steps.map((s) => s[2]);
  const before = put([['Cliente', 'pessoa', 0, 0, 0], ['Mãe', 'mulher', 1, 1, 0]]);
  const none = { looking: false, above: false };
  const run = (i, objects, view = none) => !!steps[i]({ objects, before, view });
  assert.ok(!run(0, []) && run(0, before) && !run(1, [before[0]]) && run(1, before));
  for (let i = 2; i < steps.length; i++) assert.equal(run(i, before), false, `passo ${i + 1} por fazer`);
  assert.ok(run(2, same(before, { x: 1 })) && !run(2, same(before, { a: 1 })));
  assert.ok(run(3, same(before, { a: 1 })) && !run(3, same(before, { x: 1 })));
  assert.ok(run(4, same(before, { pose: 'baixo' })) && run(4, same(before, { field: 0.9 })));
  assert.ok(run(5, before, { looking: true }) && run(6, before, { above: true }));
});

test('ler um campo: há um caminho, passo a passo', () => {
  const lesson = lessonById('licao-leitura');
  const positions = [
    lesson.people,
    [['Mãe', 'mulher', -1.6, -1, 180], ['Cliente', 'pessoa', 1, 1, 232]],
    [['Mãe', 'mulher', -1.6, -1, 52], ['Cliente', 'pessoa', 1, 1, 232]],
    [['Mãe', 'mulher', -1.6, -1, 52], ['Cliente', 'pessoa', -0.6, -0.2, 232]],
    [['Mãe', 'mulher', -1.6, -1, 52], ['Cliente', 'pessoa', -0.6, -0.2, 52]],
    [['Mãe', 'mulher', -1.6, -1, 52], ['Cliente', 'pessoa', -0.6, -0.2, 52], ['Pai', 'homem', 0.6, 0.7, 232]],
    [['Mãe', 'mulher', -1.6, -1, 52], ['Cliente', 'pessoa', -2, 2, 145], ['Pai', 'homem', 0.6, 0.7, 232]],
  ].map(put);
  lesson.steps.forEach(([title, , done], i) => {
    assert.equal(done({ objects: positions[i] }), false, `${title}: ainda por fazer`);
    assert.equal(done({ objects: positions[i + 1] }), true, `${title}: feito`);
  });
  for (const l of LESSONS) assert.ok(l.end && l.steps.every(([a, b]) => a && b));
});
