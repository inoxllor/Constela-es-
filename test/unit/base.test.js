import test from 'node:test';
import assert from 'node:assert/strict';
import { SITUATIONS, THEMES, cleanPhrase, fill, search } from '../../public/js/base.js';

test('todas as entradas estão completas', () => {
  assert.equal(new Set(SITUATIONS.map((s) => s.id)).size, SITUATIONS.length);
  for (const s of SITUATIONS) {
    assert.ok(THEMES.includes(s.theme) && s.law && s.sees && s.phrases.length, s.id);
    assert.doesNotMatch(JSON.stringify(fill(s.id)), /undefined|\{\w\}/, s.id);
  }
});

test('procura sem acentos, por tema e nas frases do terapeuta', () => {
  const ids = (...a) => search(...a).map((s) => s.id);
  assert.ok(ids('adocao').includes('adocao'));
  assert.ok(ids('HERANÇA').includes('dinheiro'));
  assert.ok(ids('', 'Casal').every((id) => ['casal', 'darreceber', 'anterior', 'culpa'].includes(id)));
  assert.deepEqual(ids('xilofone'), []);
  const own = [cleanPhrase({ text: 'O xilofone é teu.', situation: 'irmaos' })];
  assert.deepEqual(ids('xilofone', '', own), ['irmaos']);
});

test('frases do terapeuta são limpas', () => {
  assert.equal(cleanPhrase({ text: '   ' }), null);
  assert.equal(cleanPhrase(null), null);
  const p = cleanPhrase({ id: '<x>', text: ' Olá \n mundo ', situation: '__proto__', from: 3 });
  assert.match(p.id, /^[0-9a-f]{12}$/);
  assert.deepEqual([p.text, p.situation, p.from], ['Olá mundo', 'afirmacoes', '']);
});
