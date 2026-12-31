import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, previous, report } from '../../scripts/youtube-resumo.js';

const entry = (id, title, views, likes) => `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><media:group><media:community><media:starRating count="${likes}" average="5.00" min="1" max="5"/><media:statistics views="${views}"/></media:community></media:group></entry>`;

test('lê visualizações e gostos do feed público', () => {
  assert.deepEqual(parseFeed(`<feed><title>Canal</title>${entry('a-1', 'Pais &amp; filhos', 12, 3)}${entry('b_2', 'Casal', 0, 0)}</feed>`), [
    { id: 'a-1', title: 'Pais & filhos', views: 12, likes: 3 },
    { id: 'b_2', title: 'Casal', views: 0, likes: 0 },
  ]);
});

test('compara com o resumo anterior, também quando um vídeo já saiu do feed', () => {
  const first = report([{ id: 'a', title: 'A', views: 10, likes: 1 }, { id: 'velho', title: 'V', views: 7, likes: 0 }], null);
  assert.match(first, /É o primeiro resumo/);
  const second = report([{ id: 'a', title: 'A', views: 15, likes: 1 }, { id: 'n', title: 'N', views: 2, likes: 0 }], previous(first));
  assert.match(second, /\*\*\+7 visualizações/);
  assert.equal(previous(second).velho.views, 7);
});

test('com chave, aponta os comentários novos e não conta os antigos como novidade', () => {
  const v = (comments) => [{ id: 'a', title: 'A', views: 1, likes: 0, comments }];
  assert.match(report(v(3), previous(report(v(1), null))), /para ler e responder:\n- \[A\].*: \+2/);
  assert.match(report(v(3), { a: { views: 1, likes: 0 } }), /Sem comentários novos/);
});

test('um título não estraga a tabela', () => {
  assert.match(report([{ id: 'a', title: 'Ex | novo', views: 1, likes: 0 }], null), /\[Ex \\\| novo\]/);
});
