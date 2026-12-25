import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeyring, LINK_DAYS } from '../../lib/keys.js';

test('cada chave só serve para o seu papel e a sua sessão', () => {
  const k = createKeyring('segredo');
  const a = k.create();
  const b = k.create();
  assert.equal(k.check(a.id, 'host', a.host), 'ok');
  assert.equal(k.check(a.id, 'guest', a.guest), 'ok');
  assert.equal(k.check(a.id, 'host', a.guest), 'invalid');
  assert.equal(k.check(b.id, 'host', a.host), 'invalid');
  assert.equal(k.check(undefined, 'host', undefined), 'invalid');
});

test('os convites sobrevivem a um reinício e expiram', () => {
  let t = Date.now();
  const s = createKeyring('segredo', () => t).create();
  assert.equal(createKeyring('segredo', () => t).check(s.id, 'guest', s.guest), 'ok');
  assert.equal(createKeyring('outro', () => t).check(s.id, 'guest', s.guest), 'invalid');
  t += (LINK_DAYS * 24 + 1) * 3600 * 1000;
  assert.equal(createKeyring('segredo', () => t).check(s.id, 'guest', s.guest), 'expired');
});
