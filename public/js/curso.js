// Curso de introdução: lista de módulos, lição, quiz e teste final, numa só página.
import { ASKED, reference } from './curso-estudos.js';
import { CASES } from './casos.js';
import { lessonById } from './licoes.js';
import { ALL, EXTRAS, label, MODULES } from './curso-modulos.js';
import { glossary, sheets } from './curso-apoio.js';
import { listen } from './curso-audio.js';
import { certificate } from './curso-certificado.js';
import { bullets, button, el, link } from './curso-dom.js';
import { frameBox, thumb } from './curso-imagem.js';
import { explainer } from './curso-termos.js';
import KEYS from './curso-destaques.js';
import { listening } from './curso-escuta.js';
import { block, example, minutes } from './curso-licao.js';
import { stage } from './curso-movimento.js';
import { nextStep, stepsOf } from './curso-percurso.js';
import { countSeen, keepQuiz, noteReview, noteWrong, read, save, saveHeard, saveNote, saveQuiz } from './curso-progresso.js';
import { bestPass, drawExam, drawQuiz, drawReview, dueReview, EXAM_BANK, EXAM_SIZE, grade, isPass, PASS, question, QUIZ_SIZE, topicsOf, validPaper } from './curso-prova.js';
import { allVideos, moduleVideos } from './curso-videos.js';
import { PATHS } from './site.js';
import { practice } from './store.js';

const root = document.getElementById('course');
const needed = (total) => Math.ceil(total * PASS);

const COURSE = 'Curso de introdução às constelações familiares';
let leave = new AbortController();

/** Troca a página inteira e desliga o que a anterior estava a ouvir. */
function paint(title, className, ...nodes) {
  leave.abort();
  leave = new AbortController();
  document.title = title === COURSE ? COURSE : `${title} · ${COURSE}`;
  root.className = className;
  root.replaceChildren(...nodes);
  scrollTo(0, 0);
}

function show(title, ...nodes) {
  const h1 = el('h1', { textContent: title, tabIndex: -1 });
  paint(title, '', h1, ...nodes);
  return h1;
}

const passedQuiz = (m) => { const q = read().quiz[m.id]; return Boolean(q) && isPass(q.best, q.total); };

/** Por onde continuar: o módulo aberto por último, ou o primeiro que falta se esse já está feito. */
function resume() {
  const place = MODULES.find((m) => m.id === read().place);
  if (place && !passedQuiz(place)) return place;
  return MODULES.find((m) => !passedQuiz(m));
}

function hero() {
  const { place, quiz } = read();
  const m = resume();
  const started = Boolean(place) || Object.keys(quiz).length > 0;
  const start = !m ? link('#teste', 'Ir para o teste final', 'primary light')
    : link(`#${m.id}`, started ? `Continuar no módulo ${MODULES.indexOf(m) + 1}` : 'Começar o curso', 'primary light');
  const [first] = MODULES[0].examples;
  const field = stage(first, frameBox(first.frames));
  const lines = ['Marta, a amarelo, colocou a família assim. Está longe e virada para fora.', 'Marta vira-se e os outros olham para ela. A imagem é outra.'];
  const caption = el('p', { textContent: lines[0] });
  caption.setAttribute('role', 'status');
  let at = 0;
  const move = button('Ver o movimento', 'ghost', () => {
    at = 1 - at;
    field.go(at);
    caption.textContent = lines[at];
    move.textContent = at ? 'Voltar ao início' : 'Ver o movimento';
  });
  const h1 = el('h1', { textContent: COURSE, tabIndex: -1 });
  return [h1, el('section', { className: 'hero' },
    el('div', { className: 'hero-text' }, h1,
      el('p', { className: 'lead', textContent: `${MODULES.length} módulos para ler ao seu ritmo, com exercícios no campo virtual e um quiz em cada um. No fim, um teste de ${EXAM_SIZE} perguntas. São cerca de ${MODULES.reduce((n, x) => n + minutes(x), 0)} minutos de leitura, mais os exercícios.` }), start),
    el('div', { className: 'hero-field' }, field.svg, el('div', { className: 'hero-say' }, caption, move)))];
}

/** Os passos de um módulo, com os já feitos assinalados. */
const pathOf = (m) => stepsOf(m, passedQuiz(m), practice.all());

/** O ponto em que está no percurso e o passo que se segue. */
function pathPanel() {
  const all = MODULES.map(pathOf);
  const steps = all.flat();
  const done = steps.filter((s) => s.done).length;
  const next = nextStep(all, resume() ? MODULES.indexOf(resume()) : 0);
  return el('section', { className: 'panel path' }, el('h2', { textContent: 'O seu percurso' }),
    progress(done, steps.length, 'Passos do percurso'),
    el('p', { textContent: `${done} de ${steps.length} passos feitos. Em cada módulo: ler e fazer o quiz, um exercício e um caso.` }),
    ...(next ? [el('p', {}, `${done ? 'A seguir' : 'Para começar'}: `, link(next.href, next.title))] : [el('p', { textContent: 'Completou o percurso. Falta o teste final, ou repetir o que quiser.' })]),
    el('p', { className: 'help' }, 'O progresso fica só neste navegador. ', link(`${PATHS.practice}#progresso`, 'Guardar uma cópia')));
}

/** O que há para rever: agora, ou a data em que volta a haver. */
function reviewPanel() {
  const { review } = read();
  const all = Object.entries(review).filter(([id]) => question(id));
  if (!all.length) return null;
  const now = dueReview(review).length;
  const day = new Date(Math.min(...all.map(([, r]) => r.due))).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
  return el('section', { className: 'panel' }, el('h2', { textContent: 'Rever o que errou' }),
    el('p', { textContent: now ? `${now === 1 ? 'Há 1 pergunta pronta' : `Há ${now} perguntas prontas`} para rever hoje.` : `Tem ${all.length === 1 ? '1 pergunta' : `${all.length} perguntas`} na lista. A próxima volta a ${day}.` }),
    link('#rever', now ? 'Rever agora' : 'Ver a lista', now ? 'primary' : 'next'));
}

function home() {
  const { quiz, exam, results } = read();
  const last = results.at(-1);
  const card = (m) => {
    const q = quiz[m.id];
    const [x, f] = m.cover;
    const body = el('div', {}, el('p', { className: 'help', textContent: `${label(m)} · ${minutes(m)} min${m.audio ? ' · com áudio' : ''}` }), el('h2', { textContent: m.title }), el('p', { textContent: m.line }));
    const steps = MODULES.includes(m) ? pathOf(m) : [];
    if (steps.some((s) => s.done)) body.append(el('p', { className: 'marks' }, ...steps.map((s) => el('span', { className: s.done ? 'done' : '', textContent: s.done ? `${s.name}, feito` : s.name }))));
    if (q) body.append(el('p', { className: 'help', textContent: `Melhor quiz: ${q.best} em ${q.total}` }));
    return el('li', {}, el('a', { href: `#${m.id}`, className: 'module' }, thumb(m.examples[x].frames[f][1], m.examples[x].clients), body));
  };
  const [h1, top] = hero();
  paint(COURSE, 'home', top,
    el('div', { className: 'pair' }, pathPanel(), ...[reviewPanel()].filter(Boolean)),
    el('ol', { className: 'modules' }, ...MODULES.map(card)),
    el('section', {}, el('h2', { textContent: 'Módulos opcionais' }),
      el('p', { textContent: 'Para quem quer ir mais longe. Têm quiz, mas não entram no teste final.' }),
      el('ul', { className: 'modules' }, ...EXTRAS.map(card))),
    el('div', { className: 'pair' },
      el('section', { className: 'panel' }, el('h2', { textContent: 'Teste final' }),
        el('p', { textContent: `${EXAM_SIZE} perguntas sorteadas de uma base de ${EXAM_BANK.length}, repartidas por todos os módulos. Cada teste é diferente. Passa com ${needed(EXAM_SIZE)} respostas certas e recebe um certificado de participação.` }),
        ...(last ? [el('p', { className: 'help', textContent: `Último resultado: ${last.right} em ${last.total}, a ${new Date(last.at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}.` })] : []),
        el('div', { className: 'actions' }, link('#teste', exam ? 'Continuar o teste' : 'Ir para o teste final', 'primary'),
          ...(bestPass(results) ? [link('#certificado', 'Ver o certificado', 'plain')] : []))),
      el('section', { className: 'panel' }, el('h2', { textContent: 'Avaliação da prática' }),
        el('p', { textContent: 'Saber responder não é saber conduzir. Faça três estudos no campo virtual e peça um comentário a quem o acompanha.' }),
        link('#pratica', 'Ver como se faz', 'primary')),
      el('section', { className: 'panel' }, el('h2', { textContent: 'Treinar a escuta' }),
        el('p', { textContent: 'Frases de clientes, por tema. Escolha o que respondia e veja o efeito de cada resposta.' }),
        link('#escuta', 'Escolher um tema', 'primary')),
      el('section', { className: 'panel' }, el('h2', { textContent: 'Materiais de apoio' }),
        el('p', { textContent: 'O significado das palavras do curso e folhas para estudar e praticar.' }),
        el('div', { className: 'actions' }, link('#glossario', 'Glossário', 'plain'), link('#fichas', 'Fichas para imprimir', 'plain'))),
      allVideos()),
    el('p', { className: 'notice', textContent: 'Este curso dá bases teóricas. Não confere um título profissional e não substitui prática acompanhada nem supervisão. A constelação familiar não substitui cuidados médicos ou psicológicos.' }));
  return h1;
}

function exercises(ids, from) {
  return ids.length ? el('ul', {}, ...ids.map((id) => {
    const item = lessonById(id) ?? CASES.find((c) => c.id === id);
    return el('li', {}, link(`${PATHS.session}?curso=${from}#pratica.p.${id}`, item.title), ` ${item.line}`);
  })) : '';
}

/** O exercício e o caso do percurso, à frente dos outros. */
const suggested = (m) => el('ol', { className: 'steps path-steps' }, ...pathOf(m).slice(1).map((s) => el('li', {}, el('span', {},
  el('strong', { textContent: `${s.name}: ` }), link(s.href, s.title), s.done ? ' (feito)' : ` ${s.line}`))));
/** Os casos do módulo que o percurso não usa. */
const others = (m) => m.practice.filter((id) => !(MODULES.includes(m) && pathOf(m).some((s) => s.id === id)));

/** Barra de leitura no topo e secção atual marcada no índice. */
function follow(bar, targets, links) {
  let waiting = false;
  const update = () => {
    waiting = false;
    const room = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${room > 0 ? Math.min(scrollY / room, 1) : 0})`;
    const now = targets.findLastIndex((t) => t.getBoundingClientRect().top < 140);
    links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  for (const type of ['scroll', 'resize']) addEventListener(type, ask, { passive: true, signal: leave.signal });
  ask();
}

function lesson(m, part) {
  save({ place: m.id });
  const optional = EXTRAS.includes(m);
  const at = MODULES.indexOf(m);
  const next = optional ? null : MODULES[at + 1];
  const heading = (tag, textContent) => el(tag, { textContent, tabIndex: -1 });
  // Destinos do índice, pela ordem da página: secções (1, 2…) e exemplos (e1, e2…).
  const stops = [];
  const stop = (key, node) => { stops.push([key, node]); return node; };
  const explain = explainer();
  let pictures = 0;
  const sections = m.sections.map(([title, blocks], i) => el('section', {}, stop(String(i + 1), heading('h2', title)), el('p', { className: 'key', textContent: KEYS[m.id][i] }), ...blocks.map((b, k) => block(b, explain, (right) => saveHeard(`${m.id}-${k}`, right))),
    ...m.examples.filter((x) => x.after === title).map((x) => {
      pictures += 1;
      return example(x, stop(`e${pictures}`, heading('h3', x.title)), pictures === 1);
    })));
  const practice = stop(String(m.sections.length + 1), heading('h2', 'Praticar no campo'));
  const links = stops.map(([key, node]) => link(`#${m.id}/${key}`, node.tagName === 'H3' ? `Exemplo: ${node.textContent}` : node.textContent, node.tagName === 'H3' ? 'sub' : ''));
  const wide = matchMedia('(min-width: 1100px)');
  const index = el('details', { open: wide.matches }, el('summary', { textContent: 'Neste módulo' }), el('ul', { className: 'stops' }, ...links.map((a) => el('li', {}, a))));
  const contents = el('nav', { className: 'contents' }, index);
  contents.setAttribute('aria-label', 'Neste módulo');
  const note = el('textarea', { id: 'note', rows: 4, maxLength: 2500, value: read().notes[m.id] ?? '' });
  note.addEventListener('input', () => saveNote(m.id, note.value));
  const bar = el('div', { className: 'reading-bar' });
  bar.setAttribute('aria-hidden', 'true');
  const sound = m.audio ? el('div', { className: 'sound' }) : null;
  const h1 = show(m.title,
    el('p', { className: 'help', textContent: `${label(m)}${optional ? '' : ` de ${MODULES.length}`} · ${minutes(m)} min de leitura` }),
    el('p', { className: 'lead', textContent: m.line }),
    ...(sound ? [sound] : []),
    el('section', { className: 'panel' }, el('h2', { textContent: 'No fim deste módulo, saberá' }), bullets(m.aims)),
    ...(m.before ? [block({ care: m.before })] : []), contents, ...sections,
    el('section', {}, practice, ...(optional ? [] : [suggested(m)]), exercises(others(m), `${m.id}/${m.sections.length + 1}`)),
    ...[moduleVideos(m.id)].filter(Boolean),
    el('section', {}, el('h2', { textContent: 'Para pensar' }), el('label', { htmlFor: 'note', textContent: m.reflect }), note,
      el('p', { className: 'help noprint', textContent: 'As suas notas ficam só neste navegador e saem no resumo do módulo, para imprimir.' })),
    el('section', { className: 'panel noprint' }, el('h2', { textContent: 'Quiz do módulo' }),
      el('p', { textContent: `${QUIZ_SIZE} perguntas, com a explicação a seguir a cada resposta. Passa com ${needed(QUIZ_SIZE)} certas e pode repetir com outras perguntas.` }),
      link(`#${m.id}/quiz`, 'Fazer o quiz', 'primary')),
    el('p', { className: 'noprint' }, link(`#fichas/${m.id}`, 'Resumo do módulo, para imprimir', 'next')),
    el('section', {}, el('h2', { textContent: 'Fontes e leituras' }),
      el('ul', {}, ...m.sources.map(([name, url]) => el('li', {}, url ? Object.assign(link(url, name), { rel: 'noopener' }) : name)))),
    el('p', { className: 'noprint' }, next ? link(`#${next.id}`, `Módulo seguinte: ${next.title}`, 'next') : optional ? link('#', 'Voltar aos módulos', 'next') : link('#teste', 'Ir para o teste final', 'next')), bar);
  root.className = 'lesson-page';
  // Só depois de show(), que troca o sinal de saída da página.
  sound?.append(listen(m, leave.signal));
  wide.addEventListener('change', () => { index.open = wide.matches; }, { signal: leave.signal });
  follow(bar, stops.map(([, node]) => node), links);
  const target = stops.find(([key]) => key === part)?.[1];
  target?.scrollIntoView();
  return target ?? h1;
}

/** Uma pergunta com quatro opções. onChoose recebe o índice original (0 é a certa). */
function choices(item, chosen, onChoose) {
  const q = question(item.id);
  const set = el('fieldset', { className: 'choices' }, el('legend', { textContent: q.text, tabIndex: -1 }));
  for (const k of item.order) {
    const input = el('input', { type: 'radio', name: 'resposta', value: k, checked: chosen === k });
    input.addEventListener('change', () => onChoose(k));
    set.append(el('label', { className: 'choice' }, input, el('span', { textContent: q.options[k] })));
  }
  return set;
}
/** A referência do estudo de que a pergunta fala, se falar de algum. */
const cited = (id) => (ASKED[id] ? [reference(ASKED[id])] : []);
const progress = (value, max, label) => {
  const bar = el('progress', { className: 'bar', value, max });
  bar.setAttribute('aria-label', label);
  return bar;
};

/** Perguntas uma a uma, com a explicação a seguir a cada resposta. onAnswer corre a cada resposta, onEnd depois da última. */
function oneByOne(box, items, answers, onAnswer, onEnd) {
  let at = answers.length;
  function step(focus = true) {
    const item = items[at];
    let chosen = null;
    const set = choices(item, null, (k) => { chosen = k; check.disabled = false; check.textContent = 'Responder'; });
    const feedback = el('div', { className: 'feedback' });
    feedback.setAttribute('role', 'status');
    const check = button('Escolha uma resposta', 'primary', () => {
      answers[at] = chosen;
      onAnswer(item.id, chosen);
      for (const label of set.querySelectorAll('.choice')) {
        const input = label.querySelector('input');
        input.disabled = true;
        if (input.value === '0') label.classList.add('right');
        else if (input.checked) label.classList.add('wrong');
      }
      feedback.append(el('strong', { textContent: chosen === 0 ? 'Certo.' : `A resposta certa é: ${question(item.id).options[0]}` }),
        el('p', { textContent: question(item.id).why }), ...cited(item.id));
      const go = button(at + 1 < items.length ? 'Pergunta seguinte' : 'Ver o resultado', 'primary', () => {
        at += 1;
        if (at < items.length) step(); else onEnd();
      });
      check.replaceWith(go);
      go.focus();
    });
    check.disabled = true;
    box.replaceChildren(el('p', { className: 'help', textContent: `Pergunta ${at + 1} de ${items.length}` }),
      progress(at, items.length, 'Perguntas respondidas'), set, feedback, el('div', { className: 'actions' }, check));
    if (focus) set.querySelector('legend').focus();
  }
  step(false);
}

/** Os temas em que falhou mais, com ligação à secção da lição. */
function weakest(ids, title = 'Temas a rever', max = 3) {
  const topics = topicsOf(ids).slice(0, max);
  return el('div', { className: 'weak' }, el('h3', { textContent: title }), el('ul', {}, ...topics.map(([m, topic, n]) => el('li', {},
    link(`#${m.id}/${topic}`, m.sections[topic - 1][0]), ` ${label(m)}, ${n === 1 ? '1 errada' : `${n} erradas`}`))));
}
const LATER = 'As perguntas que errou voltam daqui a dois dias, em “Rever”.';

function quiz(m) {
  const kept = read().open[m.id];
  const items = validPaper(kept?.items) && Array.isArray(kept.answers) && kept.answers.length < kept.items.length ? kept.items : drawQuiz(m.id, read().seenQuiz);
  const answers = items === kept?.items ? [...kept.answers] : [];
  const box = el('section', { className: 'panel quiz' });

  function record() {
    // Com a última resposta o quiz acabou: conta já, mesmo que a página feche antes do resultado.
    if (answers.length < items.length) return keepQuiz(m.id, { items, answers });
    keepQuiz(m.id, null);
    countSeen('seenQuiz', items);
    const { right, total, wrong } = grade(items, answers);
    noteWrong(wrong.map((w) => w.id));
    saveQuiz(m.id, right, total);
  }
  function finish() {
    const r = grade(items, answers);
    const optional = EXTRAS.includes(m);
    const next = optional ? null : MODULES[MODULES.indexOf(m) + 1];
    const todo = optional ? null : pathOf(m).find((s) => !s.done);
    const title = el('h2', { textContent: r.pass ? 'Passou neste quiz' : 'Ainda não passou neste quiz', tabIndex: -1 });
    const [href, text] = todo ? [todo.href, `${todo.name}: ${todo.title}`] : next ? [`#${next.id}`, 'Módulo seguinte'] : optional ? ['#', 'Voltar aos módulos'] : ['#teste', 'Ir para o teste final'];
    box.replaceChildren(title, el('p', { className: 'big', textContent: `${r.right} em ${r.total}` }),
      el('p', { textContent: r.pass ? 'Pode seguir para o próximo passo ou repetir com outras perguntas.' : `São precisas ${needed(r.total)} certas. Releia o módulo e tente de novo: as perguntas mudam.` }),
      ...(r.wrong.length ? [weakest(r.wrong.map((w) => w.id)), el('p', { className: 'help', textContent: LATER })] : []),
      el('div', { className: 'actions' }, r.pass ? link(href, text, 'primary') : link(`#${m.id}`, 'Reler o módulo', 'primary'),
        button('Repetir o quiz', 'plain', route)),
      ...(r.wrong.length ? [el('details', { className: 'again' }, el('summary', { textContent: `Rever ${r.wrong.length === 1 ? 'a resposta errada' : `as ${r.wrong.length} respostas erradas`}` }), review(r.wrong))] : []));
    title.focus();
  }

  const h1 = show(`Quiz: ${m.title}`, box, el('p', {}, link(`#${m.id}`, 'Voltar ao módulo')));
  oneByOne(box, items, answers, record, finish);
  return h1;
}

/** As perguntas falhadas voltam dias depois, em rondas curtas. */
function again() {
  const { review: list } = read();
  const all = Object.keys(list).filter(question);
  const due = dueReview(list);
  const topics = () => weakest(all, 'Onde falhou mais', 5);
  if (!all.length) {
    return show('Rever o que errou', el('p', { className: 'lead', textContent: 'Ainda não há nada para rever.' }),
      el('p', { textContent: 'As perguntas que errar nos quizzes e no teste final juntam-se aqui. Voltam dois dias depois, e a seguir com intervalos maiores. À terceira resposta certa, saem da lista.' }),
      link('#', 'Voltar aos módulos', 'primary'));
  }
  const start = (ids) => {
    const items = drawReview(ids);
    const answers = [];
    const box = el('section', { className: 'panel quiz' });
    const h1 = show('Rever o que errou', box);
    oneByOne(box, items, answers, (id, chosen) => noteReview(id, chosen === 0), () => {
      const right = answers.filter((a) => a === 0).length;
      const left = dueReview(read().review).length;
      const title = el('h2', { textContent: 'Revisão feita', tabIndex: -1 });
      box.replaceChildren(title, el('p', { className: 'big', textContent: `${right} em ${items.length}` }),
        el('p', { textContent: 'As certas voltam mais tarde, ou saem da lista se já foi a terceira vez. As erradas voltam daqui a dois dias.' }),
        el('div', { className: 'actions' }, left ? button(`Rever mais ${Math.min(left, QUIZ_SIZE)}`, 'primary', () => start(dueReview(read().review))) : link('#', 'Voltar aos módulos', 'primary')));
      title.focus();
    });
    h1.focus({ preventScroll: true });
  };
  const soon = Object.entries(list).filter(([id]) => question(id)).sort((a, b) => a[1].due - b[1].due).map(([id]) => id);
  return show('Rever o que errou',
    el('section', { className: 'panel' },
      el('p', { textContent: due.length ? `${due.length === 1 ? 'Há 1 pergunta pronta' : `Há ${due.length} perguntas prontas`} para hoje, em ${all.length} na lista.` : `Hoje não há perguntas para rever. ${all.length === 1 ? 'Há 1' : `Há ${all.length}`} na lista, e a próxima volta a ${new Date(list[soon[0]].due).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}.` }),
      el('p', { className: 'help', textContent: 'Esperar uns dias antes de repetir ajuda a memória. À terceira resposta certa, a pergunta sai da lista.' }),
      due.length ? button('Começar a revisão', 'primary', () => start(due)) : button('Rever já, mesmo assim', 'plain', () => start(soon))),
    topics());
}

/** As respostas erradas, com a certa e a explicação. No teste final, também o módulo a reler. */
function review(wrong, withModule = false) {
  return el('ul', { className: 'review' }, ...wrong.map(({ id, chosen }) => {
    const q = question(id);
    const m = ALL.find((x) => x.id === q.module);
    return el('li', {}, el('strong', { textContent: q.text }),
      el('p', { textContent: chosen === null ? 'Ficou sem resposta.' : `Respondeu: ${q.options[chosen]}` }),
      el('p', { textContent: `Certa: ${q.options[0]}` }), el('p', { className: 'help', textContent: q.why }), ...cited(id),
      ...(withModule ? [el('p', {}, link(`#${q.module}/${q.topic}`, `Reler: ${label(m)}, ${m.sections[q.topic - 1][0]}`))] : []));
  }));
}

function examIntro() {
  const { results } = read();
  const start = button('Começar o teste', 'primary', () => {
    save({ exam: { items: drawExam(read().seenExam), answers: [], at: 0 } });
    route();
  });
  return show('Teste final',
    el('section', { className: 'panel' },
      el('p', { textContent: `${EXAM_SIZE} perguntas, quatro respostas possíveis, uma certa. Passa com ${needed(EXAM_SIZE)} certas e recebe um certificado de participação.` }),
      bullets(['Pode saltar perguntas, voltar atrás e mudar respostas até entregar.', 'Se fechar a página, continua onde ficou, neste navegador.', 'As correções aparecem no fim. Se repetir, o sorteio muda.']),
      el('p', { className: 'help', textContent: 'Aconselha-se a passar primeiro em todos os quizzes.' }), start),
    ...(results.length ? [el('section', {}, el('h2', { textContent: 'Resultados anteriores' }),
      el('ul', { className: 'scores' }, ...results.slice(-5).reverse().map((r) => el('li', {},
        el('span', { textContent: new Date(r.at).toLocaleString('pt-PT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }),
        el('span', { textContent: `${r.right} em ${r.total}${isPass(r.right, r.total) ? ', passou' : ''}` }))))),
      ...(bestPass(results) ? [el('p', {}, link('#certificado', 'Ver o certificado'))] : [])] : []));
}

function exam() {
  const saved = read().exam;
  if (!saved || !validPaper(saved.items)) return examIntro();
  const { items } = saved;
  const answers = [...saved.answers];
  let at = Math.min(saved.at, items.length - 1);
  const box = el('section', { className: 'panel quiz' });
  const count = () => items.filter((_, i) => answers[i] != null).length;
  const keep = () => save({ exam: { items, answers, at } });

  function step(focus = true) {
    const status = el('p', { className: 'help' });
    const bar = progress(0, items.length, 'Perguntas respondidas');
    const grid = el('div', { className: 'jump' }, ...items.map((_, i) => {
      const b = button(String(i + 1), '', () => move(i));
      if (i === at) b.setAttribute('aria-current', 'true');
      return b;
    }));
    const hand = button('Entregar o teste', at === items.length - 1 ? 'primary' : 'plain', () => {
      const missing = items.length - count();
      if (missing && !hand.dataset.sure) {
        hand.dataset.sure = '1';
        hand.textContent = `${missing === 1 ? 'Falta 1 resposta' : `Faltam ${missing} respostas`}. Entregar mesmo assim?`;
        return;
      }
      deliver();
    });
    const update = () => {
      status.textContent = `Pergunta ${at + 1} de ${items.length}. Respondidas: ${count()}.`;
      bar.value = count();
      [...grid.children].forEach((b, i) => {
        b.classList.toggle('answered', answers[i] != null);
        b.setAttribute('aria-label', `Pergunta ${i + 1}${answers[i] != null ? ', respondida' : ''}`);
      });
    };
    const set = choices(items[at], answers[at], (k) => { answers[at] = k; keep(); update(); });
    const back = button('Anterior', 'plain', () => move(at - 1));
    back.disabled = at === 0;
    const actions = el('div', { className: 'actions' }, back);
    if (at < items.length - 1) actions.append(button('Seguinte', 'primary', () => move(at + 1)));
    actions.append(hand);
    box.replaceChildren(status, bar, set, actions, el('details', {}, el('summary', { textContent: 'Ver todas as perguntas' }), grid));
    update();
    if (focus) set.querySelector('legend').focus();
  }
  function move(i) { at = i; keep(); step(); }
  function deliver() {
    const r = grade(items, answers);
    countSeen('seenExam', items);
    noteWrong(r.wrong.map((w) => w.id));
    save({ exam: null, results: [...read().results, { at: Date.now(), right: r.right, total: r.total }].slice(-20) });
    result(r).focus();
  }

  const h1 = show('Teste final', box);
  step(false);
  return h1;
}

function result(r) {
  const name = (id) => MODULES.find((m) => m.id === id).title;
  return show(r.pass ? 'Passou no teste final' : 'Ainda não passou no teste',
    el('section', { className: 'panel' }, el('p', { className: 'big', textContent: `${r.right} em ${r.total}` }),
      el('p', { textContent: r.pass ? 'Parabéns. Veja em baixo o que convém rever antes de praticar com pessoas.' : `São precisas ${needed(r.total)} certas. Reveja os módulos com menos respostas certas e tente de novo.` }),
      el('div', { className: 'actions' }, ...(r.pass ? [link('#certificado', 'Obter o certificado', 'primary')] : []), link('#', 'Voltar aos módulos', r.pass ? 'plain' : 'primary'), button('Fazer outro teste', 'plain', route))),
    ...(r.wrong.length ? [el('section', { className: 'panel' }, weakest(r.wrong.map((w) => w.id), 'Temas mais fracos', 5), el('p', { className: 'help', textContent: LATER }))] : []),
    el('section', {}, el('h2', { textContent: 'Por módulo' }),
      el('ul', { className: 'scores' }, ...Object.entries(r.byModule).filter(([, s]) => s.total).map(([id, s]) => el('li', {}, link(`#${id}`, name(id)), el('span', { textContent: `${s.right} em ${s.total}` }))))),
    ...(r.wrong.length ? [el('section', {}, el('h2', { textContent: 'O que rever' }),
      review(r.wrong, true))] : []));
}

/** A parte que nenhum teste mede: estudos feitos no campo e comentados por uma pessoa. */
function practiceReview() {
  const steps = (list) => el('ol', { className: 'steps' }, ...list.map((t) => el('li', {}, el('span', { textContent: t }))));
  return show('Avaliação da prática',
    el('p', { className: 'lead', textContent: 'Um teste mostra o que sabe. Três estudos comentados mostram como olha, o que pergunta e quando para.' }),
    el('section', {}, el('h2', { textContent: 'O que faz o aluno' }), steps([
      'Abre um campo livre e coloca uma história inventada, ou a de alguém que deu autorização, sem nomes verdadeiros.',
      'No menu Mais, guarda a imagem inicial antes do primeiro movimento.',
      'Faz poucos movimentos. Em cada um, escreve nas notas o que viu, o que pensou e o que perguntaria.',
      'Escreve também o que o faria parar, e para quem encaminharia.',
      'No menu Mais, exporta o estudo e envia o ficheiro a quem o acompanha.',
    ]), link(`${PATHS.session}?curso=pratica#pratica.p.e${Date.now().toString(36)}`, 'Abrir um campo livre', 'primary')),
    el('section', {}, el('h2', { textContent: 'O que faz quem acompanha' }), steps([
      'Na página inicial da prática, abre o estudo recebido e compara a imagem inicial com a atual.',
      'Escreve o comentário no fim do estudo, exporta-o e devolve o ficheiro.',
      'Ao terceiro estudo, preenche a grelha e conversa com o aluno.',
    ]), el('p', {}, link('#fichas/avaliacao', 'Grelha para imprimir', 'next'))),
    el('section', { className: 'panel' }, el('h2', { textContent: 'Os três estudos' }),
      bullets(['Um tema de família em que haja mais do que uma leitura.', 'Uma decisão, com duas opções e um recurso.', 'Um pedido em que o melhor seja parar ou não constelar.'])),
    el('p', { className: 'notice', textContent: 'O site não envia nada: o ficheiro segue por si, de pessoa para pessoa. Esta avaliação não dá um certificado e não autoriza a trabalhar com clientes sem formação e supervisão.' }));
}

function route() {
  const [id, part] = location.hash.slice(1).split('/');
  for (const a of document.querySelectorAll('.subnav a')) {
    if (a.hash.slice(1) === (ALL.some((x) => x.id === id) ? '' : id)) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
  const m = ALL.find((x) => x.id === id);
  if (id === 'pratica') return practiceReview();
  if (id === 'teste') return exam();
  if (id === 'certificado') return certificate(show);
  if (id === 'rever') return again();
  if (id === 'escuta') return listening(part, show);
  if (id === 'glossario') return glossary(ALL, show);
  if (id === 'fichas') return sheets(ALL, part, show);
  if (m) return part === 'quiz' ? quiz(m) : lesson(m, part);
  return home();
}
const opened = route();
// Quem entra por uma ligação a uma secção começa aí também com o teclado e o leitor de ecrã.
if (location.hash.includes('/')) opened.focus({ preventScroll: true });
addEventListener('hashchange', () => route().focus({ preventScroll: true }));
