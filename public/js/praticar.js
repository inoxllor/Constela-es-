import { card, day } from './cartao.js';
import { CASES } from './casos.js';
import { practiceCode } from './codigo.js';
import { el, link } from './curso-dom.js';
import { isPass, ORDER, read } from './curso-progresso.js';
import { scene } from './entrada-campo.js';
import { LESSONS } from './licoes.js';
import { map } from './mapa.js';
import { PATHS, PRACTICE_ONLY } from './site.js';
import { exportProgress, importProgress } from './progresso.js';
import { importStudy, practice, studies, token } from './store.js';

if (!PRACTICE_ONLY && !token.get()) location.replace('/entrar');

function studyCard(s) {
  const count = s.objects.length === 1 ? '1 representante' : `${s.objects.length} representantes`;
  const remove = el('button', { type: 'button', className: 'plain danger', textContent: 'Apagar' });
  remove.addEventListener('click', () => {
    // O segundo toque confirma.
    if (remove.dataset.sure) { studies.remove(s.id); return render(); }
    remove.dataset.sure = '1';
    remove.textContent = 'Apagar mesmo?';
  });
  return el('li', { className: 'case' }, el('a', { href: `${PATHS.session}#pratica.p.${s.id}` }, map(s.objects),
    el('div', {}, el('h3', { textContent: s.name || 'Estudo sem nome' }), el('p', { className: 'help', textContent: `${day(s.savedAt)} · ${count}${s.comment ? ' · com comentário' : ''}` }))),
  ...(s.note ? [el('details', {}, el('summary', { textContent: 'A sua nota' }), el('p', { textContent: s.note }))] : []), remove);
}

const newStudy = () => `${PATHS.session}#pratica.p.e${Date.now().toString(36)}`;
document.getElementById('free').addEventListener('click', () => { location.href = newStudy(); });
// O cartão é uma ligação: cada toque leva a um estudo novo, também noutro separador.
document.getElementById('freeDoor').addEventListener('click', (e) => { e.currentTarget.href = newStudy(); });

document.getElementById('importStudy').addEventListener('click', () => document.getElementById('studyFile').click());
document.getElementById('studyFile').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try { location.href = `${PATHS.session}#pratica.p.${(await importStudy(file)).id}`; } catch (err) { document.getElementById('studyNote').textContent = err.message; }
});

const $ = (id) => document.getElementById(id);
$('saveProgress').addEventListener('click', () => {
  exportProgress();
  $('progressNote').textContent = 'O ficheiro foi para as transferências deste aparelho. Envie-o para o outro aparelho e abra-o nesta página.';
});
$('loadProgress').addEventListener('click', () => $('progressFile').click());
$('progressFile').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try {
    const n = await importProgress(file);
    render();
    $('progressNote').textContent = `Ficheiro aberto. Neste aparelho tem agora: quizzes feitos, ${n.quizzes}; notas do curso, ${n.notes}; casos e tutoriais, ${n.cases}; estudos, ${n.studies}.`;
  } catch (err) { $('progressNote').textContent = err.message; }
});
$('useCode').addEventListener('click', () => { $('codeNote').textContent = ''; $('codeDialog').showModal(); });
$('codeClose').addEventListener('click', () => $('codeDialog').close());
$('codeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const found = practiceCode.open($('codeValue').value);
  if (!found) return void ($('codeNote').textContent = 'Este código não está completo ou não é da prática. Os das sessões com clientes só abrem no site das sessões.');
  const id = `e${Date.now().toString(36)}`;
  try { studies.save(id, { objects: found.objects }); } catch { return void ($('codeNote').textContent = 'Este aparelho não tem espaço para guardar mais um estudo.'); }
  location.href = `${PATHS.session}#pratica.p.${id}`;
});

/** O que ficou a meio: o curso, o último estudo e o próximo caso. */
function unfinished(done) {
  const list = [];
  const { place, quiz, review } = read();
  if (PRACTICE_ONLY && place) {
    const q = quiz[place];
    const name = place.startsWith('e') ? `módulo opcional ${place.slice(1)}` : `módulo ${ORDER.indexOf(place) + 1}`;
    list.push(q && isPass(q.best, q.total) ? [PATHS.course, 'Continuar o curso'] : [`${PATHS.course}#${place}`, `Curso, ${name}`]);
  }
  const due = PRACTICE_ONLY ? Object.values(review).filter((r) => r.due <= Date.now()).length : 0;
  if (due) list.push([`${PATHS.course}#rever`, `Rever ${due === 1 ? '1 pergunta' : `${due} perguntas`}`]);
  const [study] = studies.all();
  if (study) list.push([`${PATHS.session}#pratica.p.${study.id}`, `Estudo: ${study.name || 'sem nome'}`]);
  const next = CASES.find((c) => !done[c.id]);
  if (next && CASES.some((c) => done[c.id])) list.push([`${PATHS.session}#pratica.p.${next.id}`, `Próximo caso: ${next.title}`]);
  return list;
}

const first = document.getElementById('first');
first.href = `${PATHS.session}#pratica.p.${LESSONS[0].id}`;
document.getElementById('learn').href = PATHS.course;
document.getElementById('caseCount').textContent = `${CASES.length} casos inventados, em que os representantes dizem o que sentem.`;
scene(document.getElementById('scene'));
/** O curso liga a "Guardar o progresso", que está recolhido. */
const openTarget = () => {
  const box = document.getElementById(location.hash.slice(1));
  if (box?.tagName !== 'DETAILS') return;
  box.open = true;
  box.scrollIntoView();
};
addEventListener('hashchange', openTarget);
openTarget();

function render() {
  document.getElementById('studies').replaceChildren(...studies.all().map(studyCard));
  const done = practice.all();
  document.getElementById('lessons').replaceChildren(...LESSONS.map((l) => card(l, done[l.id])));
  const open = unfinished(done);
  document.getElementById('start').replaceChildren(...(open.length
    ? [el('h2', { textContent: 'Continuar onde ficou' }), el('ul', {}, ...open.map(([href, text], i) => el('li', {}, link(href, text, i ? 'ghost' : 'primary light'))))]
    : [first]));
}
render();
// Ao voltar atrás, o navegador pode mostrar a página tal como estava.
addEventListener('pageshow', render);
