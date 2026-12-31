import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, THEMES, startObjects } from '../../public/js/casos.js';
import { situation } from '../../public/js/base.js';
import { readField } from '../../public/js/leitura.js';
import { cleanObject } from '../../public/js/objects.js';
import { connectLocal } from '../../public/js/local.js';
import { clientName, named, progress, voice, voices, withName } from '../../public/js/pratica.js';

// Um caminho que resolve cada caso: [x, z, para quem olha, figura se for nova].
const PATHS = {
  triangulo: { Mãe: [-1.6, -0.5, 'Pai'], Pai: [1.6, -0.5, 'Mãe'], Cliente: [0, 2, [0, -0.5]] },
  casal: { Cliente: [-0.7, 0, 'Companheiro'], Companheiro: [0.7, 0, 'Cliente'] },
  interrompido: { Mãe: [-2, -1.5, 'Cliente'], Cliente: [-0.8, -0.6, 'Mãe'] },
  excluido: { Avó: [0.6, -1, 'Tio'], Tio: [2, -0.6, 'Cliente'], Cliente: [0, 0.8, 'Tio'] },
  substituicao: { Avô: [0, -2, 'Pai', 'homem'], Pai: [0, -0.5, [0, 4]], Cliente: [0, 2, [0, 4]] },
  amparo: { Avó: [0, -1.8, 'Mãe', 'mulher'], Mãe: [0, -0.4, 'Cliente'], Cliente: [0, 1, [0, 4]] },
  seguir: { Cliente: [0, 0.5, 'Filha'], Filha: [1, 1.8, 'Cliente'] },
  sintoma: { Cliente: [0, 0.6, 'Sintoma'], Avô: [-1.6, -1.2, 'Cliente'], Sintoma: [1.8, 0, [0, 0]] },
  trabalho: { Cliente: [0, 0.3, 'Trabalho'] },
  adocao: { Cliente: [-0.3, 0.6, 'Mãe biológica'] },
  recomposta: { Cliente: [0.8, 1.6, 'Filha'], Companheira: [1.9, 1.6, 'Filha'], 'Mãe da filha': [-3, -0.8, 'Filha'] },
  anterior: { Cliente: [0, 0.4, 'André'], André: [-2.8, -0.6, 'Cliente'], Companheiro: [1.5, 0.4, 'André'] },
  emigracao: { Avó: [-1.9, -1.4, 'Avô'], Avô: [0.4, -1.8, 'Avó'], Cliente: [0, 3, [0, 0]] },
  paiausente: { Mãe: [0, -1.2, 'Cliente'], Cliente: [0, 0.4, 'Trabalho'] },
  naocontado: { Pai: [0.6, -1.4, 'Irmão'], Cliente: [0, 0.8, 'Irmão'], Irmão: [2.4, 0.2, 'Pai'] },
  heranca: { Cliente: [-1.5, -0.2, 'Irmão'], Irmão: [1.5, -0.2, 'Cliente'], Casa: [0, 1.8, [0, 4]] },
  trauma: { Cliente: [0, 1.4, 'Medo'] },
  empresa: { Pai: [0, -1.9, 'Cliente'], Cliente: [0, -0.4, [1.4, 1.2]], Equipa: [0, 1.6, 'Cliente'] },
  equipa: { Cliente: [1.6, -1, 'Dona Lurdes'], Equipa: [-0.6, -0.8, 'Quem chega'] },
};

function solve(c) {
  const list = startObjects(c);
  for (const [label, [x, z, , kind]] of Object.entries(PATHS[c.id])) {
    let o = list.find((p) => p.label === label);
    if (!o) list.push(o = { ...startObjects({ people: [[label, kind, 0, 0, 0]] })[0] });
    Object.assign(o, { x, z, pose: 'pe' });
  }
  for (const [label, [, , to]] of Object.entries(PATHS[c.id])) {
    const o = list.find((p) => p.label === label);
    const at = Array.isArray(to) ? { x: to[0], z: to[1] } : list.find((p) => p.label === to);
    o.a = Math.atan2(at.x - o.x, at.z - o.z);
  }
  return list;
}

for (const c of CASES.filter((x) => x.dynamic)) {
  test(`caso ${c.id}: mostra a dinâmica e tem um caminho`, () => {
    const start = startObjects(c);
    for (const o of start) assert.ok(cleanObject(o), 'o campo aceita o representante');
    assert.equal(readField(start)[0].kind, c.dynamic);
    assert.ok(progress(c, start).every((g) => !g.done), 'nada está feito à partida');
    assert.deepEqual(progress(c, solve(c)).filter((g) => !g.done), []);
    assert.ok(progress(c, []).every((g) => !g.done), 'um campo vazio não cumpre nada');
    assert.equal(c.options.filter(([id]) => id === c.dynamic).length, 1);
    for (const [id, text, why] of c.options) assert.ok(situation(id) && text && (why || id === c.dynamic));
    assert.notDeepEqual(voices(solve(c)).map((v) => v.text), voices(start).map((v) => v.text));
  });
}

for (const c of CASES.filter((x) => !x.dynamic)) {
  test(`caso ${c.id}: começa num campo válido, tem caminho e nenhuma resposta sem explicação`, () => {
    const start = startObjects(c);
    for (const o of start) assert.ok(cleanObject(o));
    assert.ok(progress(c, start).every((g) => !g.done), 'nada está feito à partida');
    if (c.goals.length) assert.deepEqual(progress(c, solve(c)).filter((g) => !g.done), []);
    assert.ok(c.readings || c.decision);
    for (const r of c.readings ?? []) assert.ok(r.text && r.for && r.against && r.ask.includes('?'), r.text);
    if (c.readings) assert.ok(c.readings.length >= 3);
    if (c.decision) {
      assert.equal(c.decision.options.filter(([, , right]) => right).length, 1);
      assert.ok(c.decision.options.every(([text, why]) => text && why) && c.decision.then.length && /112/.test(c.decision.care));
    }
  });
}

test('as vozes tratam o cliente pelo nome', () => {
  for (const c of CASES) assert.match(clientName(c), /^\p{Lu}\p{Ll}+$/u, c.id);
  const c = CASES.find((x) => x.id === 'casal');
  const said = voices(withName(c, solve(c))).map((v) => v.text).join(' ');
  assert.ok(/Tiago/.test(said) && !/Cliente/.test(said), said);
  assert.ok(progress(c, solve(c)).every((g) => g.done), 'os movimentos continuam a reconhecer Cliente');
});

test('nos textos de um caso, o cliente tem nome e a família leva artigo', () => {
  const c = CASES.find((x) => x.id === 'triangulo');
  assert.equal(named(c, c).goals[0][0], 'Inês sai do meio dos pais');
  const [mae, pai, ines] = withName(c, startObjects(c));
  assert.equal(voice(ines, [mae, pai, ines]), 'Tenho a mãe de um lado e o pai do outro. Quase não me consigo mexer.');
  assert.match(voice(mae, [mae, { ...ines, x: mae.x, z: mae.z + 2, a: Math.PI }]), /Inês/);
});

test('os representantes falam conforme o lugar', () => {
  const [mae, pai, cliente] = startObjects(CASES.find((c) => c.id === 'triangulo'));
  const all = [mae, pai, cliente];
  assert.match(voice(cliente, all), /de um lado e .* do outro/);
  const facingPair = [{ ...mae, a: Math.PI / 2 }, { ...pai, a: -Math.PI / 2 }, cliente];
  assert.match(voice(facingPair[0], facingPair), /Cliente está no meio/);
  assert.match(voice(cliente, [cliente]), /silêncio/);
  const [morta] = startObjects({ people: [['Avó', 'mulher', 0, 0, 0, 'deitado']] });
  assert.match(voice(morta, [morta]), /Ninguém olha/);
  const [vela] = startObjects({ people: [['Morte', 'vela', 0, 0, 0]] });
  assert.equal(voice(vela, [vela, mae]), '');
  assert.equal(voices([vela, mae]).length, 1);
});

test('a sessão local segue as regras do servidor, sem rede', async () => {
  const got = [];
  const c = CASES[0];
  const net = connectLocal({ sid: 'eu', objects: startObjects(c), onMessage: (m) => got.push(m), onStatus: (ok) => got.push(ok) });
  assert.deepEqual(got, [], 'nada chega antes de a ligação estar pronta');
  await null;
  assert.ok(got.includes(true));
  const state = got.findLast((m) => m.t === 'state');
  assert.equal(state.objects.length, 3);
  net.send({ t: 'upd', id: state.objects[0].id, p: { x: 99 }, n: 1 });
  net.send({ t: 'undo' });
  await null;
  assert.equal(got.find((m) => m.t === 'upd').p.x <= 4, true);
  assert.deepEqual(got.at(-1).objects, state.objects);
  net.stop();
  assert.equal(net.send({ t: 'clear' }), false);
});

test('cada caso tem um tema da lista e nenhum tema fica vazio', () => {
  assert.deepEqual([...new Set(CASES.map((c) => c.theme))].sort(), Object.keys(THEMES).sort());
});
