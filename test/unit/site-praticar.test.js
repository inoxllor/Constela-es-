import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../../scripts/site-praticar.js';

const DOCS = fileURLToPath(new URL('../../docs', import.meta.url));
const files = async (dir) => (await readdir(dir, { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(dir.length + 1)).sort();

test('docs/ está atualizado e não leva chamada nem servidor', async (t) => {
  const tmp = await mkdtemp(join(tmpdir(), 'praticar-'));
  t.after(() => rm(tmp, { recursive: true }));
  await build(tmp);
  const list = await files(tmp);
  assert.deepEqual(await files(DOCS), list, 'corra: npm run praticar');
  for (const f of list) {
    const now = await readFile(join(tmp, f));
    assert.ok(now.equals(await readFile(join(DOCS, f))), `${f} mudou; corra: npm run praticar`);
    if (f.startsWith('js/')) assert.doesNotMatch(now.toString(), /getUserMedia|RTCPeerConnection|new WebSocket|'\/vendor/, f);
  }
  assert.ok(!list.includes('js/painel.js'));
});
