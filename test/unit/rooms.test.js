import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanObject } from '../../lib/objects.js';
import { createRooms } from '../../lib/rooms.js';

function setup() {
  let t = 1e6;
  const rooms = createRooms({ now: () => t });
  const person = (sid) => {
    const m = { sid, info: { name: sid }, got: [], closed: null, send: (x) => m.got.push(structuredClone(x)), close: (c, r) => { m.closed = r; } };
    return m;
  };
  const join = (role, sid) => {
    const m = person(sid);
    const room = rooms.join('s', role, m);
    return { ...m, m, room, do: (msg) => rooms.handle(room, role, m, msg), leave: () => rooms.leave(room, role, m), last: (k) => m.got.filter((x) => x.t === k).at(-1) };
  };
  return { rooms, join, wait: (ms) => { t += ms; } };
}
const mae = { id: 'aaaaaa', kind: 'mulher', label: 'Mãe', x: 1, z: 1, a: 0 };

test('os dois recebem cada mudança pela mesma ordem', () => {
  const { join } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  h.do({ t: 'add', obj: mae });
  g.do({ t: 'upd', id: mae.id, p: { x: 2 }, n: 7 });
  const only = (x) => x.got.filter((m) => ['add', 'upd'].includes(m.t));
  assert.deepEqual(only(h), only(g));
  assert.equal(h.last('upd').p.x, 2);
  assert.equal(h.last('upd').by, 'g');
});

test('o terapeuta pode reservar o movimento para si', () => {
  const { join } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  h.do({ t: 'add', obj: mae });
  h.do({ t: 'lock', guestCanMove: false });
  for (const m of [{ t: 'upd', id: mae.id, p: { x: 0 } }, { t: 'del', id: mae.id }, { t: 'undo' }]) g.do(m);
  assert.equal(h.room.list()[0].x, 1);
  for (const m of [{ t: 'lock', guestCanMove: true }, { t: 'clear' }, { t: 'end' }]) g.do(m);
  assert.equal(h.room.guestCanMove, false);
  assert.equal(h.room.list().length, 1);
});

test('valores inválidos são recusados ou trazidos para dentro do campo', () => {
  const { join } = setup();
  const h = join('host', 'h');
  h.do({ t: 'add', obj: { ...mae, x: 100, z: 0, label: 'x'.repeat(200), color: 'url(x)' } });
  const o = h.room.list()[0];
  assert.ok(Math.hypot(o.x, o.z) <= 4.0001);
  assert.equal(o.label.length, 32);
  assert.match(o.color, /^#[0-9a-f]{6}$/);
  h.do({ t: 'add', obj: { id: 'bbbbbb', kind: 'constructor' } });
  h.do({ t: 'upd', id: mae.id, p: { x: NaN, z: 'a', kind: 'homem', __proto__: { a: 1 } } });
  h.do({ t: '__proto__' });
  h.do(null);
  assert.deepEqual(h.room.list(), [o]);
});

test('limpar um objeto já limpo não o altera', () => {
  for (const a of [Math.PI, -Math.PI, 1.23456789, 7]) {
    const once = cleanObject({ ...mae, a, x: 3.9, z: 3.9 });
    assert.deepEqual(cleanObject(once), once);
  }
});

test('anular desfaz um arrasto inteiro de uma vez', () => {
  const { join, wait } = setup();
  const h = join('host', 'h');
  h.do({ t: 'add', obj: mae });
  for (let i = 0; i < 20; i++) { h.do({ t: 'upd', id: mae.id, p: { x: -i / 10, z: 0 } }); wait(50); }
  h.do({ t: 'undo' });
  assert.equal(h.last('state').objects[0].x, 1);
  h.do({ t: 'undo' });
  assert.equal(h.last('state').objects.length, 0);
});

test('depois de um reinício o terapeuta repõe o campo uma única vez', () => {
  const { join } = setup();
  const g = join('guest', 'g');
  g.do({ t: 'add', obj: mae });
  assert.equal(g.room.list().length, 0, 'o cliente espera pelo terapeuta');
  const h = join('host', 'h');
  assert.equal(h.last('welcome').fresh, true);
  h.do({ t: 'restore', objects: [mae], guestCanMove: false });
  assert.equal(g.last('state').objects.length, 1);
  assert.equal(g.last('state').guestCanMove, false);
  h.do({ t: 'restore', objects: [] });
  assert.equal(g.room.list().length, 1);
});

test('um segundo separador substitui o primeiro sem o cliente ver uma saída', () => {
  const { join } = setup();
  const h1 = join('host', 'h1');
  const g = join('guest', 'g');
  const h2 = join('host', 'h2');
  assert.equal(h1.m.closed, 'replaced');
  h1.leave();
  assert.equal(g.last('peer').peer.sid, 'h2');
  h1.do({ t: 'add', obj: mae });
  assert.equal(h2.room.list().length, 0);
});

test('terminar fecha os dois e impede nova entrada', () => {
  const { rooms, join } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  h.do({ t: 'end' });
  assert.equal(g.last('ended').t, 'ended');
  assert.equal(g.m.closed, 'ended');
  assert.equal(rooms.isEnded('s'), true);
  assert.equal(rooms.size(), 0);
});
