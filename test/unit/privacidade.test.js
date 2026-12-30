import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createApp } from '../../lib/app.js';
import { memoryBookings } from '../../lib/marcacoes.js';
import { createPrivacy, toHtml, toText } from '../../lib/privacidade.js';

const flat = (html) => html.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ').trim();

test('o texto de origem passa para o editor e volta igual', async () => {
  const html = await readFile(new URL('../../public/privacidade.html', import.meta.url), 'utf8');
  const part = /<!-- texto -->([\s\S]*)<!-- fim do texto -->/.exec(html)[1];
  const text = toText(part);
  assert.doesNotMatch(text, /<|&\w+;/);
  assert.match(text, /^## Que dados/);
  assert.equal(flat(toHtml(text)), flat(part));
});

test('o que se escreve nunca passa a código da página', () => {
  assert.equal(toHtml('<script>x</script> & "a"').trim(), '<p>&lt;script&gt;x&lt;/script&gt; &amp; &quot;a&quot;</p>');
  assert.equal(toHtml('[a](javascript:alert(1))').includes('<a'), false);
  assert.equal(toHtml('[a](https://b.pt/"onclick="x)').includes('"onclick'), false);
});

test('só o dono muda a página, e a data muda com ela', async (t) => {
  const store = memoryBookings();
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'x' }, {}, { booking: { store, mail: async () => {}, site: '' } });
  const base = `http://localhost:${await app.listen(0)}`;
  t.after(() => app.close());
  const post = async (path, body) => { const r = await fetch(base + path, { method: 'POST', body: JSON.stringify(body) }); return { status: r.status, ...await r.json() }; };
  const page = async (path = '/privacidade') => (await fetch(base + path)).text();
  const { token } = await post('/api/entrar', { code: 'raizes' });
  const path = '/api/negocio/privacidade';
  assert.equal((await post(path, { text: '## A\n\nb' })).status, 401);

  const first = await post(path, { token });
  assert.equal(first.changed, false);
  const before = await page();
  assert.equal((await post(path, { token, text: first.text })).changed, false, 'guardar sem mudar não conta');
  assert.equal(await page(), before);
  assert.equal((await post(path, { token, text: ' \n ' })).status, 400);
  assert.equal((await post(path, { token, text: 'x'.repeat(40001) })).status, 400);

  const saved = await post(path, { token, text: '## Título $& meu\r\n\r\n- **Um:** dois\n- três' });
  assert.equal(saved.changed, true);
  for (const p of ['/privacidade', '/privacidade.html']) {
    const now = await page(p);
    assert.match(now, /<h2>Título \$&amp; meu<\/h2>\s*<ul>\s*<li><strong>Um:<\/strong> dois<\/li>\s*<li>três<\/li>/);
    assert.match(now, /id="who"/);
    assert.doesNotMatch(now, /Que dados, para quê/);
    assert.match(now, new RegExp(`Última atualização: ${new Date().toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon', day: 'numeric', month: 'long', year: 'numeric' })}`));
  }
  assert.equal((await post(path, { token, restore: true })).changed, false);
  assert.equal(await page(), before);
});

test('se a base falhar, fica o último texto lido', async (t) => {
  t.mock.method(console, 'error', () => {});
  const store = memoryBookings();
  await store.setPrivacy({ text: 'O meu texto', at: 0 });
  const privacy = createPrivacy({ store });
  assert.match(await privacy.page(), /O meu texto/);
  store.privacy = async () => { throw new Error('em baixo'); };
  assert.match(await privacy.page(), /O meu texto/);
});
