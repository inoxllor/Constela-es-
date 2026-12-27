// A lista de casos, por tema e por nível.
import { card } from './cartao.js';
import { CASES, LEVELS, THEMES } from './casos.js';
import { button, el } from './curso-dom.js';
import { PRACTICE_ONLY } from './site.js';
import { practice, token } from './store.js';

if (!PRACTICE_ONLY && !token.get()) location.replace('/entrar');

const $ = (id) => document.getElementById(id);
const KEPT = 'filtro-casos';

$('theme').append(...Object.entries(THEMES).map(([value, textContent]) => el('option', { value, textContent })));
$('level').append(...LEVELS.map((value) => el('option', { value, textContent: value })));
// Quem volta de um caso encontra a lista como a deixou.
try {
  const { theme = '', level = '', todo = false } = JSON.parse(sessionStorage.getItem(KEPT)) ?? {};
  Object.assign($('theme'), { value: theme });
  Object.assign($('level'), { value: level });
  $('todo').checked = todo;
} catch { /* sem armazenamento: começa sem filtros */ }

function render() {
  const [theme, level, todo] = [$('theme').value, $('level').value, $('todo').checked];
  try { sessionStorage.setItem(KEPT, JSON.stringify({ theme, level, todo })); } catch { /* fica só nesta visita */ }
  const done = practice.all();
  const matching = CASES.filter((c) => (!theme || c.theme === theme) && (!level || c.level === level));
  const found = matching.filter((c) => !(todo && done[c.id]));
  const practised = CASES.filter((c) => done[c.id]).length;
  $('count').textContent = `${found.length === CASES.length ? `${CASES.length} casos` : `${found.length} de ${CASES.length} casos`}${practised ? `. Já praticou ${practised}.` : '.'}`;
  $('cases').replaceChildren(...LEVELS.map((name) => [name, found.filter((c) => c.level === name)]).filter(([, list]) => list.length).map(([name, list]) => el('section', {},
    el('h2', { textContent: name }),
    el('ul', { className: 'cases' }, ...list.map((c) => card(c, done[c.id]))))));
  if (!found.length) $('cases').append(el('p', { textContent: matching.length ? 'Já praticou todos os casos desta escolha.' : 'Não há casos com esta combinação.' }), button('Mostrar todos os casos', 'primary', () => { $('filters').reset(); render(); $('theme').focus(); }));
}
$('filters').addEventListener('change', render);
$('filters').addEventListener('submit', (e) => e.preventDefault());
render();
// Ao voltar atrás, o navegador pode mostrar a página tal como estava.
addEventListener('pageshow', render);
