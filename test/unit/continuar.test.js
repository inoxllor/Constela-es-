import test from 'node:test';
import assert from 'node:assert/strict';
import { createResume } from '../../lib/continuar.js';
import { calendarFile } from '../../public/js/calendario.js';
import { practiceCode } from '../../public/js/codigo.js';
import { cleanList } from '../../public/js/objects.js';
import { KINDS } from '../../public/js/shared.js';

test('o código leva o campo, cifrado, e só este site o abre', () => {
  const list = cleanList(Object.keys(KINDS).map((kind, i) => ({ id: `figura${i}`, kind, label: `Avó ${i}`, x: i / 5, z: -1.234, a: 1.5, pose: 'baixo', field: 0.35 })));
  const resume = createResume('segredo', () => 1000);
  const code = resume.seal(list);
  assert.match(code, /^[\w-]+$/);
  assert.ok(code.length < 700, `${code.length} letras`);
  const { objects, at } = resume.open(` ${code.slice(0, 40)}\n${code.slice(40)} `);
  assert.equal(at, 1000);
  const shape = ({ id, x, z, a, ...rest }) => ({ ...rest, x: x.toFixed(2), z: z.toFixed(2), a: a.toFixed(2) });
  assert.deepEqual(objects.map(shape), list.map(shape));
  assert.notEqual(resume.seal(list), code);
  assert.equal(createResume('outro').open(code), null);
  for (const bad of ['', 'abc', code.slice(0, -4), code.replace(/.$/, (c) => (c === 'A' ? 'Q' : 'A')).replace(/^./, (c) => (c === 'A' ? 'B' : 'A')), null, {}]) assert.equal(resume.open(bad), null);
});

test('o código da prática abre na prática e nas sessões, mas não o contrário', () => {
  const list = cleanList([{ id: 'figura1', kind: 'mulher', label: 'Avó Conceição 🌿', x: 1, z: -2, a: 0.5, pose: 'pe', field: 0.5 }]);
  const code = practiceCode.seal(list, 1000);
  assert.match(code, /^pratica\.[\w-]+$/);
  for (const found of [practiceCode.open(`\n${code} `), createResume('segredo').open(code)]) {
    assert.equal(found.at, 1000);
    assert.deepEqual(found.objects.map((o) => [o.label, o.x, o.z]), [['Avó Conceição 🌿', 1, -2]]);
  }
  for (const bad of [createResume('segredo').seal(list), code.slice(0, -6), 'pratica.', 'pratica.bnVsbA', '', null]) assert.equal(practiceCode.open(bad), null);
});

test('ficheiro de calendário', () => {
  const file = calendarFile({ id: 'abc', start: Date.parse('2027-01-14T10:00:00Z'), service: { minutes: 60 }, status: 'pedido', url: `https://exemplo.pt/marcacao#${'x'.repeat(80)}` });
  assert.match(file, /DTSTART:20270114T100000Z\r\nDTEND:20270114T110000Z/);
  assert.match(file, /STATUS:TENTATIVE/);
  for (const line of file.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.match(file.replaceAll('\r\n ', ''), /por confirmar/);
});
