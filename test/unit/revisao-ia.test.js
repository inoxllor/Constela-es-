import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { perguntar, preparar, regras } from '../../scripts/revisao-ia.js';

test('a revisão por IA deixa de fora ficheiros gerados e corta diffs enormes', () => {
  const bloco = (f) => `diff --git a/${f} b/${f}\n+novo\n`;
  const { texto, cortado } = preparar(bloco('package-lock.json') + bloco('js/vendor-three.js') + bloco('lib/app.js'));
  assert.equal(texto, bloco('lib/app.js'));
  assert.equal(cortado, false);
  assert.deepEqual(preparar(bloco('a.js'), 10), { texto: 'diff --git', cortado: true });
});

test('a revisão por IA lê as regras do AGENTS.md', async () => {
  assert.equal(regras('# T\n\n## Regras\n\n- uma\n- duas\n\n## Outra\nx'), '- uma\n- duas');
  assert.ok(regras(await readFile(new URL('../../AGENTS.md', import.meta.url), 'utf8')).length > 100);
});

test('o Gemini sobrecarregado passa ao modelo alternativo; uma chave recusada não insiste', async () => {
  const urls = [];
  const pedir = async (url) => {
    urls.push(url);
    return url.includes('lite') ? Response.json({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }) : Response.json({}, { status: 503 });
  };
  assert.deepEqual(await perguntar('s', [], { chave: 'x', pedir, espera: 0 }), { ok: true, texto: 'ok', modelo: 'gemini-flash-lite-latest' });
  assert.equal(urls.length, 3);
  let vezes = 0;
  const recusar = async () => { vezes++; return Response.json({ error: { message: 'chave' } }, { status: 403 }); };
  assert.equal((await perguntar('s', [], { chave: 'x', pedir: recusar, espera: 0 })).ok, false);
  assert.equal(vezes, 1);
});
