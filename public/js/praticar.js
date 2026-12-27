import { CASES, LEVELS, startObjects } from './casos.js';
import { LESSONS } from './licoes.js';
import { map } from './mapa.js';
import { PATHS, PRACTICE_ONLY } from './site.js';
import { importStudy, practice, studies, token } from './store.js';

if (!PRACTICE_ONLY && !token.get()) location.replace('/entrar');

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function card(c, past) {
  const text = el('div', {}, el('h3', { textContent: c.title }), el('p', { textContent: c.line }));
  if (past) text.append(el('p', { className: 'state', textContent: `${c.steps ? 'Concluída' : 'Praticado'} a ${new Date(past.doneAt).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}` }));
  const item = el('li', { className: 'case' }, el('a', { href: `${PATHS.session}#pratica.p.${c.id}` }, map(startObjects(c)), text));
  if (past?.note) item.append(el('details', {}, el('summary', { textContent: 'A sua nota' }), el('p', { textContent: past.note })));
  return item;
}

function studyCard(s) {
  const count = s.objects.length === 1 ? '1 representante' : `${s.objects.length} representantes`;
  const day = new Date(s.savedAt).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
  const remove = el('button', { type: 'button', className: 'plain danger', textContent: 'Apagar' });
  remove.addEventListener('click', () => {
    // O segundo toque confirma.
    if (remove.dataset.sure) { studies.remove(s.id); return render(); }
    remove.dataset.sure = '1';
    remove.textContent = 'Apagar mesmo?';
  });
  return el('li', { className: 'case' }, el('a', { href: `${PATHS.session}#pratica.p.${s.id}` }, map(s.objects),
    el('div', {}, el('h3', { textContent: s.name || 'Estudo sem nome' }), el('p', { className: 'help', textContent: `${day} · ${count}${s.comment ? ' · com comentário' : ''}` }))),
  ...(s.note ? [el('details', {}, el('summary', { textContent: 'A sua nota' }), el('p', { textContent: s.note }))] : []), remove);
}

document.getElementById('free').addEventListener('click', () => { location.href = `${PATHS.session}#pratica.p.e${Date.now().toString(36)}`; });

document.getElementById('importStudy').addEventListener('click', () => document.getElementById('studyFile').click());
document.getElementById('studyFile').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try { location.href = `${PATHS.session}#pratica.p.${(await importStudy(file)).id}`; } catch (err) { document.getElementById('studyNote').textContent = err.message; }
});

function render() {
  document.getElementById('studies').replaceChildren(...studies.all().map(studyCard));
  const done = practice.all();
  document.getElementById('lessons').replaceChildren(...LESSONS.map((l) => card(l, done[l.id])));
  document.getElementById('cases').replaceChildren(...LEVELS.map((level) => el('section', {},
    el('h2', { textContent: level }),
    el('ul', { className: 'cases' }, ...CASES.filter((c) => c.level === level).map((c) => card(c, done[c.id]))))));
}
render();
// Ao voltar atrás, o navegador pode mostrar a página tal como estava.
addEventListener('pageshow', render);
