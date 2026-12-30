import test from 'node:test';
import assert from 'node:assert/strict';
import { createIce, turnUrls } from '../../lib/ice.js';

test('endereços TURN escritos de várias maneiras nunca impedem a chamada', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.deepEqual(turnUrls('turn:a.pt:3478, turn:a.pt:3478?transport=tcp'), ['turn:a.pt:3478', 'turn:a.pt:3478?transport=tcp']);
  assert.deepEqual(turnUrls('a.pt:3478'), ['turn:a.pt:3478']);
  assert.deepEqual(turnUrls('"turns://a.pt:443"\nturn:192.0.2.1'), ['turns:a.pt:443', 'turn:192.0.2.1']);
  assert.deepEqual(turnUrls('turn:a.pt:3478:3478, turn:<endereço>, https://a.pt'), []);
  const ice = (env) => createIce(env)();
  const full = { TURN_URLS: 'turn:a.pt', TURN_USERNAME: ' u ', TURN_CREDENTIAL: ' p\n' };
  assert.deepEqual((await ice(full))[1], { urls: ['turn:a.pt'], username: 'u', credential: 'p' });
  for (const missing of [{ TURN_URLS: 'turn:x:y:z' }, { TURN_USERNAME: '' }, { TURN_CREDENTIAL: undefined }]) assert.equal((await ice({ ...full, ...missing })).length, 1);
});
