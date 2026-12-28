import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanObject } from '../../public/js/objects.js';
import { appName, cleanCallUrl } from '../../public/js/chamada-externa.js';
import { createResume } from '../../lib/continuar.js';
import { createRooms } from '../../public/js/rooms.js';

function setup({ resume } = {}) {
  let t = 1e6;
  const rooms = createRooms({ now: () => t, resume });
  const person = (sid) => {
    const m = { sid, info: { name: sid }, got: [], closed: null, send: (x) => m.got.push(structuredClone(x)), close: (c, r) => { m.closed = r; } };
    return m;
  };
  /** O cliente entra já autorizado, exceto com { wait: true }. */
  const join = (role, sid, { wait = false, part, ...more } = {}) => {
    const m = Object.assign(person(sid), role !== 'host' ? { pid: `p-${sid}` } : {}, more);
    const room = rooms.join('s', role, m);
    if (role !== 'host' && !wait) rooms.act('s', 'admit', m.pid, part);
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

test('quem pediu para parar diz que já pode continuar, e o terapeuta decide', () => {
  const { join } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  const par = join('guest', 'par', { part: 'pair' });
  g.do({ t: 'stop' });
  par.do({ t: 'ready', on: true });
  h.do({ t: 'ready', on: true });
  assert.equal(h.last('veil').veil.ready, false, 'só quem parou o pode dizer');
  g.do({ t: 'ready', on: true });
  assert.equal(h.last('veil').veil.ready, true);
  assert.ok(h.room.veil, 'o campo continua tapado');
  g.do({ t: 'ready', on: false });
  assert.equal(h.last('veil').veil.ready, false);
});

test('um casal entra pelo mesmo convite, só se o terapeuta o disser', () => {
  const { rooms, join } = setup();
  const h = join('host', 'h');
  h.do({ t: 'restore', objects: [] });
  const g = join('guest', 'g');
  const par = join('guest', 'par', { wait: true });
  h.do({ t: 'admit', pid: 'p-par' });
  assert.equal(par.last('welcome'), undefined, 'autorizar sem o dizer não junta ninguém');
  h.do({ t: 'admit', pid: 'p-par', part: 'pair' });
  assert.equal(par.last('welcome').role, 'guest');
  assert.deepEqual(h.last('group').list.map((p) => p.part), ['guest', 'pair']);
  par.do({ t: 'add', obj: mae });
  assert.equal(g.last('add').obj.label, 'Mãe');
  par.do({ t: 'sel', id: mae.id });
  assert.equal(h.last('sel'), undefined, 'a seleção do terapeuta segue só o cliente principal');
  h.do({ t: 'part', pid: 'p-par', part: 'obs' });
  assert.equal(h.last('group').list[1].part, 'pair');

  // Perde a ligação e volta sem pedir outra vez
  par.leave();
  assert.equal(h.last('group').list.length, 1);
  assert.equal(rooms.status('s').guest.name, 'g');
  const back = join('guest', 'par', { wait: true, hasTicket: true });
  assert.ok(back.last('welcome'));
  h.do({ t: 'expel', pid: 'p-par' });
  assert.equal(back.m.closed, 'expelled');
  assert.equal(rooms.status('s').guest.name, 'g');
});

test('quem espera sabe se o terapeuta já pode ver o pedido', () => {
  const { rooms, join, wait } = setup();
  const g = join('guest', 'g', { wait: true });
  const ready = () => g.last('waiting').ready;
  assert.equal(ready(), false);
  rooms.watch('s', 15000);
  assert.equal(ready(), true, 'painel aberto');
  wait(16000);
  rooms.sweep();
  assert.equal(ready(), false, 'painel fechado');
  const h = join('host', 'h');
  assert.equal(ready(), true);
  h.leave();
  assert.equal(ready(), false);
});

test('o relógio conta desde que o cliente entra, ou até à hora marcada', () => {
  const { rooms, join, wait } = setup();
  const min = 60000;
  const h = join('host', 'h');
  assert.equal(h.last('clock').endsAt, null);
  const g = join('guest', 'g');
  const start = h.last('clock').startedAt;
  assert.equal(h.last('clock').endsAt, start + 60 * min);
  assert.equal(g.last('clock'), undefined, 'só o terapeuta o vê');
  rooms.plan('s', { start: start - 5 * min, minutes: 50 });
  h.do({ t: 'duration', minutes: 50 });
  assert.equal(h.last('clock').endsAt, start + 45 * min, 'começou cinco minutos tarde');
  h.do({ t: 'duration', minutes: 9999 });
  assert.equal(h.last('clock').minutes, 50);
  g.leave();
  wait(24 * 60 * min);
  join('guest', 'g');
  assert.equal(h.last('clock').endsAt, h.last('clock').startedAt + 50 * min, 'noutro dia, recomeça');
});

test('o código monta o campo noutra sessão', () => {
  const resume = createResume('segredo');
  const one = setup({ resume });
  const h = one.join('host', 'h');
  const g = one.join('guest', 'g');
  const r = one.join('group', 'r', { part: 'rep' });
  h.do({ t: 'add', obj: mae });
  h.do({ t: 'code' });
  assert.equal(g.last('code'), undefined);
  g.do({ t: 'end', code: true });
  h.do({ t: 'end', code: true });
  const { code } = g.last('ended');
  assert.equal(r.last('ended').code, undefined, 'o grupo não o recebe');

  const two = setup({ resume });
  const h2 = two.join('host', 'h');
  const g2 = two.join('guest', 'g');
  g2.do({ t: 'resume', code: 'xpto' });
  assert.equal(g2.last('resumed').ok, false);
  g2.do({ t: 'resume', code });
  assert.deepEqual(h2.room.list().map(({ label, x, z }) => [label, x, z]), [['Mãe', 1, 1]]);
  // Com o campo ocupado, decide o terapeuta
  g2.do({ t: 'resume', code });
  assert.equal(g2.last('resumed').asked, true);
  assert.equal(h2.last('resumeAsk').code, code);
});

test('o cliente para e o campo fica tapado até o terapeuta o voltar a mostrar', () => {
  const { join } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  h.do({ t: 'add', obj: mae });
  g.do({ t: 'stop' });
  assert.deepEqual(h.last('veil').veil, { by: 'guest', name: 'g', pid: 'p-g', ready: false });
  g.do({ t: 'upd', id: mae.id, p: { x: 3 } });
  g.do({ t: 'veil', on: false });
  assert.equal(h.room.list()[0].x, 1, 'parado, o cliente não move');
  assert.ok(h.room.veil, 'só o terapeuta volta a mostrar');
  g.leave();
  assert.ok(join('guest', 'g', { hasTicket: true }).last('welcome').veil, 'quem volta encontra o campo tapado');
  h.do({ t: 'veil', on: false });
  assert.equal(h.last('veil').veil, null);
});

test('grupo: o representante só move a sua figura e o observador não move nada', () => {
  const { join, rooms } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  const pai = { ...mae, id: 'bbbbbb', kind: 'homem', label: 'Pai', x: -1 };
  h.do({ t: 'add', obj: mae });
  h.do({ t: 'add', obj: pai });
  const waiting = join('group', 'r', { wait: true });
  assert.deepEqual(h.last('people').waiting, [{ pid: 'p-r', name: 'r', group: true }]);
  assert.equal(waiting.last('welcome'), undefined, 'espera por autorização');
  rooms.act('s', 'admit', 'p-r', 'rep');
  const o = join('group', 'o', { part: 'obs' });
  h.do({ t: 'part', pid: 'p-r', stands: mae.id });
  assert.deepEqual(g.last('group').list.map((p) => [p.name, p.part, p.stands]), [['g', 'guest', null], ['r', 'rep', mae.id], ['o', 'obs', null]]);
  const at = (id) => h.room.list().find((x) => x.id === id);
  waiting.do({ t: 'upd', id: mae.id, p: { x: 0, label: 'Outra' } });
  waiting.do({ t: 'upd', id: pai.id, p: { x: 0 } });
  o.do({ t: 'upd', id: pai.id, p: { x: 0 } });
  for (const m of [{ t: 'add', obj: { ...mae, id: 'cccccc' } }, { t: 'del', id: mae.id }, { t: 'undo' }, { t: 'clear' }, { t: 'part', pid: 'p-r', part: 'obs' }]) { waiting.do(m); o.do(m); }
  assert.deepEqual([at(mae.id).x, at(mae.id).label, at(pai.id).x, h.room.list().length], [0, 'Mãe', -1, 2]);
  h.do({ t: 'part', pid: 'p-r', part: 'obs' });
  assert.equal(h.last('group').list[1].stands, null);
  h.do({ t: 'expel', pid: 'p-o' });
  assert.equal(o.m.closed, 'expelled');
  assert.equal(h.last('group').list.length, 2);
});

test('grupo: sinais da chamada seguem para uma só pessoa e a conversa anterior não se mostra', () => {
  const { join, wait } = setup();
  const h = join('host', 'h');
  const g = join('guest', 'g');
  g.do({ t: 'chat', text: 'só para o terapeuta' });
  wait(10);
  const r = join('group', 'r', { part: 'rep' });
  assert.deepEqual(r.last('welcome').chat, []);
  g.do({ t: 'sig', to: 'r', d: 1 });
  assert.deepEqual(r.last('sig'), { t: 'sig', from: 'g', d: 1 });
  assert.equal(h.last('sig'), undefined);
  r.do({ t: 'chat', text: 'olá' });
  assert.equal(h.last('chat').msg.pid, 'p-r');
  h.leave();
  assert.equal(r.last('peer').peer, null);
});

test('depois de um reinício o grupo volta com os mesmos lugares e o campo continua tapado', () => {
  const { join } = setup();
  const r = join('group', 'r', { wait: true, hasTicket: true });
  const novo = join('group', 'n', { wait: true });
  const h = join('host', 'h');
  h.do({ t: 'restore', objects: [mae], parts: [['p-r', 'rep', mae.id], ['x', 'chefe', null]], veil: { by: 'guest', name: 'g' } });
  assert.equal(r.last('welcome').group[0].stands, mae.id);
  assert.equal(r.last('welcome').veil.by, 'guest');
  assert.equal(novo.last('welcome'), undefined);
});
