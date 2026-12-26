import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanObject } from '../../public/js/objects.js';
import { appName, cleanCallUrl } from '../../public/js/chamada-externa.js';
import { createRooms } from '../../public/js/rooms.js';

function setup() {
  let t = 1e6;
  const rooms = createRooms({ now: () => t });
  const person = (sid) => {
    const m = { sid, info: { name: sid }, got: [], closed: null, send: (x) => m.got.push(structuredClone(x)), close: (c, r) => { m.closed = r; } };
    return m;
  };
  /** O cliente entra já autorizado, exceto com { wait: true }. */
  const join = (role, sid, { wait = false, ...more } = {}) => {
    const m = Object.assign(person(sid), role === 'guest' ? { pid: `p-${sid}` } : {}, more);
    const room = rooms.join('s', role, m);
    if (role === 'guest' && !wait) rooms.act('s', 'admit', m.pid);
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

test('o cliente só entra depois de autorizado', () => {
  const { join } = setup();
  const h = join('host', 'h');
  h.do({ t: 'add', obj: mae });
  const g = join('guest', 'Ana', { wait: true });
  assert.deepEqual(g.m.got.map((x) => x.t), ['waiting'], 'não recebe nada do campo');
  assert.deepEqual(h.last('people').waiting, [{ pid: 'p-Ana', name: 'Ana' }]);
  for (const m of [{ t: 'admit', pid: 'p-Ana' }, { t: 'del', id: mae.id }, { t: 'sig', d: 1 }]) g.do(m);
  assert.equal(g.last('welcome'), undefined);
  assert.equal(h.last('sig'), undefined);
  h.do({ t: 'admit', pid: 'p-Ana' });
  assert.equal(g.last('welcome').objects.length, 1);
  assert.equal(h.last('people').guest.name, 'Ana');

  const second = join('guest', 'Rui', { wait: true });
  h.do({ t: 'admit', pid: 'p-Rui' });
  assert.equal(second.last('welcome'), undefined, 'um cliente de cada vez');
  h.do({ t: 'refuse', pid: 'p-Rui' });
  assert.equal(second.m.closed, 'refused');
});

test('quem é expulso só volta com nova autorização', () => {
  const { join } = setup();
  const h = join('host', 'h');
  h.do({ t: 'restore', objects: [] });
  const g = join('guest', 'Ana', { hasTicket: true });
  g.do({ t: 'expel', pid: 'p-Ana' });
  assert.equal(g.m.closed, null, 'o cliente não expulsa ninguém');
  h.do({ t: 'expel', pid: 'p-Ana' });
  assert.equal(g.m.closed, 'expelled');
  assert.equal(h.last('peer').peer, null);
  g.do({ t: 'add', obj: mae });
  assert.equal(h.room.list().length, 0);
  const again = join('guest', 'Ana', { wait: true, hasTicket: true });
  assert.equal(again.last('welcome'), undefined);
  h.do({ t: 'admit', pid: 'p-Ana' });
  assert.equal(again.last('welcome').t, 'welcome');
});

test('depois de um reinício volta quem estava autorizado, mas não quem foi expulso', () => {
  const { join } = setup();
  const bad = join('guest', 'Rui', { wait: true, hasTicket: true });
  const good = join('guest', 'Ana', { wait: true, hasTicket: true });
  const h = join('host', 'h');
  assert.equal(good.last('welcome'), undefined, 'espera pela lista do terapeuta');
  h.do({ t: 'restore', objects: [mae], expelled: ['p-Rui'] });
  assert.equal(good.last('welcome').objects.length, 1);
  assert.equal(bad.last('welcome'), undefined);
  good.leave();
  assert.equal(join('guest', 'Ana', { wait: true, hasTicket: true }).last('welcome').t, 'welcome', 'recarregar não pede outra vez');
});

test('carregar um ficheiro substitui o campo e pode ser anulado', () => {
  const { join } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  h.do({ t: 'add', obj: mae });
  g.do({ t: 'load', objects: [] });
  assert.equal(h.room.list().length, 1);
  h.do({ t: 'load', objects: [{ ...mae, id: 'cccccc', label: 'Avó' }, { lixo: true }] });
  assert.deepEqual(g.last('state').objects.map((o) => o.label), ['Avó']);
  h.do({ t: 'undo' });
  assert.deepEqual(g.last('state').objects.map((o) => o.label), ['Mãe']);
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

test('chat: os dois recebem, quem volta vê o que se escreveu, outra pessoa não', () => {
  const { join } = setup();
  const h = join('host', 'h');
  let g = join('guest', 'g');
  g.do({ t: 'chat', text: '  Não oiço nada \n' });
  h.do({ t: 'chat', text: 'x'.repeat(5000) });
  h.do({ t: 'chat', text: '   ' });
  assert.deepEqual(h.got.filter((m) => m.t === 'chat'), g.got.filter((m) => m.t === 'chat'));
  assert.deepEqual([h.room.chat.length, h.room.chat[0].text, h.room.chat[0].from, h.room.chat[1].text.length], [2, 'Não oiço nada', 'guest', 1000]);
  g.leave();
  g = join('guest', 'g');
  assert.equal(g.last('welcome').chat.length, 2);
  g.leave();
  assert.equal(join('guest', 'outra').last('welcome').chat.length, 0);
});

test('chamada noutra app: só o terapeuta a define, e só com https', () => {
  const { join } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  g.do({ t: 'outside', url: 'https://mau.exemplo/' });
  assert.equal(h.room.outside, null);
  h.do({ t: 'outside', url: 'https://meet.google.com/abc-defg-hij' });
  assert.equal(g.last('outside').url, 'https://meet.google.com/abc-defg-hij');
  h.do({ t: 'outside', url: 'javascript:alert(1)' });
  assert.equal(g.last('outside').url, null);
});

test('ligações de chamada', () => {
  assert.equal(cleanCallUrl('Junta-te: https://call.whatsapp.com/video/abc 😀'), 'https://call.whatsapp.com/video/abc');
  assert.equal(cleanCallUrl(' meet.google.com/abc-defg-hij '), 'https://meet.google.com/abc-defg-hij');
  for (const bad of ['', 'olá', 'http://meet.google.com/a', 'https://localhost/', 'https://a:b@exemplo.pt/', 'data:text/html,x', null]) assert.equal(cleanCallUrl(bad), null, String(bad));
  assert.equal(appName('https://us05web.zoom.us/j/1'), 'Zoom');
  assert.equal(appName('https://meet.google.com.exemplo.pt/'), 'meet.google.com.exemplo.pt');
});
