import test from 'node:test';
import assert from 'node:assert/strict';
import { compass, readField, roleOf } from '../../public/js/leitura.js';

let n = 0;
const kinds = { Mãe: 'mulher', Pai: 'homem', Cliente: 'pessoa', Filha: 'menina', Morte: 'vela', Avó: 'mulher', Sintoma: 'pedra' };
/** a em graus: 0 olha para Sul, 90 para Este, 180 para Norte. */
const put = (label, x, z, deg = 0, pose = 'pe') =>
  ({ id: `o${++n}aaaa`, label, kind: kinds[label] ?? 'pessoa', x, z, a: (deg * Math.PI) / 180, pose, field: 0.5, color: '#b5482f' });
const found = (...objs) => readField(objs).map((s) => s.kind);

test('reconhece o papel pelo nome', () => {
  assert.equal(roleOf({ label: 'Ana (mãe)' }), 'mae');
  assert.equal(roleOf({ label: 'Avô materno' }), 'avo');
  assert.equal(roleOf({ label: 'Maria' }), null);
  assert.equal(roleOf({ label: '' }), null);
});

test('filho entre os pais', () => {
  assert.equal(found(put('Mãe', -1.5, 0, 90), put('Pai', 1.5, 0, -90), put('Cliente', 0, 0))[0], 'triangulo');
  assert.ok(!found(put('Mãe', -1.5, 0, 90), put('Pai', 1.5, 0, -90), put('Cliente', 0, 2, 180)).includes('triangulo'));
});

test('lugares de pais e filhos', () => {
  assert.ok(found(put('Mãe', 0, 0, 0, 'baixo'), put('Cliente', 0, 1.5, 180)).includes('substituicao'));
  assert.ok(found(put('Mãe', 0, 0, 0), put('Cliente', 0, -1.2, 0)).includes('amparo'));
  assert.ok(found(put('Mãe', 0, -1, 0), put('Cliente', 0, 0.5, 0)).includes('forca'));
  assert.ok(found(put('Mãe', 0, -1, 0), put('Cliente', 0, 1, 180)).includes('encontro'));
  assert.ok(found(put('Mãe', 0, -2, 180), put('Cliente', 0, 2, 0)).includes('interrompido'));
  assert.ok(found(put('Mãe', 0, -1, 0), put('Filha', 0, 1, 180)).includes('encontro'), 'sem cliente, a filha é a referência');
});

test('exclusão, luto, olhar para fora e pai em falta', () => {
  assert.ok(found(put('Mãe', -1, 0, 90), put('Cliente', 0, 0, -90), put('Avó', 0, 3.5, 0)).includes('excluido'));
  const grief = readField([put('Cliente', 0, 1, 180), put('Morte', 0, 0)]);
  assert.equal(grief[0].kind, 'seguir');
  assert.match(grief[0].care, /1411/);
  assert.ok(found(put('Tio', 2, 0, 90), put('Cliente', -1, 0, 90)).includes('fora'));
  assert.ok(found(put('Mãe', -1, 0, 90), put('Cliente', 0, 0, -90), put('Avó', -1, 1, 180)).includes('falta'));
});

test('duas mães ou dois pais são um casal, sem perguntar por outro', () => {
  const [ana, rita] = [{ ...put('Mãe', -1.5, 0, 90), label: 'Ana (mãe)' }, { ...put('Mãe', 1.5, 0, -90), label: 'Rita (mãe)' }];
  const middle = found(ana, rita, put('Cliente', 0, 0));
  assert.equal(middle[0], 'triangulo');
  assert.ok(!middle.includes('falta'));
  assert.equal(found(put('Pai', -1.5, 0, 90), put('Pai', 1.5, 0, -90), put('Cliente', 0, 0))[0], 'triangulo');
  assert.ok(found({ ...ana, a: -Math.PI / 2 }, rita, put('Cliente', 0, 3, 180)).includes('casal'));
  const adopted = found({ ...ana, label: 'Mãe adotiva' }, { ...rita, label: 'Mãe biológica' }, put('Cliente', 0, 0));
  assert.ok(!adopted.includes('triangulo'), 'a mãe biológica e a adotiva não são um casal');
  assert.ok(!found({ ...ana, label: 'Mãe' }, { ...rita, label: 'Mãe do Marco' }, put('Cliente', 0, 0)).includes('triangulo'));
});

test('antes de aproximar, há um aviso de segurança', () => {
  for (const s of [
    ...readField([put('Pai', -1, -1, 45), put('Cliente', 2.5, 2.5, 45)]),
    ...readField([put('Pai', -1, 0, 90), put('Cliente', 1.5, 0, -90)]),
  ]) assert.match(s.care, /violência/, s.kind);
  const pair = readField([put('Cliente', -1, 0, -90), { ...put('Pai', 1, 0, 90), label: 'Companheiro' }]);
  assert.match(pair.find((s) => s.kind === 'casal').care, /116 006/);
});

test('um tema no campo abre a sua entrada', () => {
  assert.ok(found(put('Dinheiro', 1, 0), put('Cliente', 0, 0)).includes('dinheiro'));
});

test('campo vazio ou estranho não falha', () => {
  assert.deepEqual(readField([]), []);
  const same = put('Mãe', 0, 0);
  for (const s of readField([same, { ...same, id: 'zzzzzz', label: 'Cliente' }, { ...same, id: 'yyyyyy', label: 'Pai' }])) {
    assert.ok(s.title && s.path && s.phrases.length);
    assert.doesNotMatch(JSON.stringify(s), /undefined|\{\w\}/);
  }
});

test('pontos cardeais: o Norte fica ao fundo e o Este à direita', () => {
  assert.equal(compass(0).name, 'Sul');
  assert.equal(compass(Math.PI).name, 'Norte');
  assert.equal(compass(-Math.PI).name, 'Norte');
  assert.equal(compass(Math.PI / 2).name, 'Este');
  assert.equal(compass(-Math.PI / 2).name, 'Oeste');
  assert.equal(compass((-3 * Math.PI) / 4).name, 'Noroeste');
});

test('objetivo e duas opções abrem a sua entrada da base', () => {
  const o = (id, label, kind, x) => ({ id, label, kind, x, z: 0, a: 0, pose: 'pe', field: 0.5 });
  const kinds = (list) => readField(list).map((s) => s.kind);
  const client = o('c', 'Cliente', 'mulher', 0);
  assert.ok(kinds([client, o('g', 'Objetivo', 'bandeira', 2)]).includes('objetivo'));
  const s = readField([client, o('a', 'Opção A', 'porta', 2), o('b', 'Opção B', 'porta', -2)]).find((x) => x.kind === 'escolha');
  assert.equal(s.title, 'Cliente entre Opção A e Opção B');
  assert.ok(!kinds([client, o('a', 'Opção A', 'porta', 2)]).includes('escolha'));
});

test('uma herança entre irmãos abre a entrada das partilhas, e sozinha a do dinheiro', () => {
  const me = put('Cliente', -1.5, 0, 90);
  assert.ok(found(me, put('Irmão', 1.5, 0, -90), put('Herança', 0, 0)).includes('heranca'));
  assert.ok(found(me, put('Herança', 0, 0)).includes('dinheiro'));
});
