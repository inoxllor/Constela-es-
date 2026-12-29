import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIce } from '../../lib/ice.js';

const KEYS = { CLOUDFLARE_TURN_KEY_ID: 'id', CLOUDFLARE_TURN_API_TOKEN: 'segredo' };
const reply = (body, ok = true, status = 201) => async () => ({ ok, status, json: async () => body });
const RELAY = { urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' };
const onlyStun = (servers) => servers.length === 1 && servers[0].urls[0].startsWith('stun:');

test('sem chaves, ou só com uma, fica em falta e não contacta ninguém', async () => {
  for (const env of [{}, { CLOUDFLARE_TURN_KEY_ID: 'id' }]) {
    const ice = createIce(env, () => assert.fail('não devia contactar'));
    assert.equal(ice.state(), 'em-falta');
    assert.ok(onlyStun(await ice()));
  }
});

test('com chaves aceites passa a ok e reutiliza a resposta', async () => {
  let calls = 0;
  const ice = createIce(KEYS, (...a) => { calls += 1; return reply({ iceServers: [RELAY] })(...a); });
  assert.equal(ice.state(), 'por-verificar');
  assert.deepEqual(await ice(), [RELAY]);
  await ice();
  assert.equal(ice.state(), 'ok');
  assert.equal(calls, 1);
});

test('chaves recusadas ou resposta sem TURN: falhou, mas a ligação direta continua', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const f of [reply({}, false, 401), reply({}), reply({ iceServers: [{ urls: ['stun:x'] }] })]) {
    const ice = createIce(KEYS, f);
    assert.ok(onlyStun(await ice()));
    assert.equal(ice.state(), 'falhou');
  }
});

test('depois de uma falha volta a tentar', async (t) => {
  t.mock.method(console, 'error', () => {});
  let up = false;
  const ice = createIce(KEYS, () => (up ? reply({ iceServers: RELAY }) : reply({}, false, 500))());
  await ice();
  up = true;
  assert.deepEqual(await ice(), [RELAY]);
  assert.equal(ice.state(), 'ok');
});

test('outro servidor TURN fica definido', async () => {
  const ice = createIce({ TURN_URLS: 'turn:a, turns:b', TURN_USERNAME: 'u', TURN_CREDENTIAL: 'c' });
  assert.equal(ice.state(), 'definida');
  assert.deepEqual((await ice())[1].urls, ['turn:a', 'turns:b']);
});
