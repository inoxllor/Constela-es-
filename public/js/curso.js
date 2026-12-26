// Curso de formação: lista de módulos, lição, quiz e teste final, numa só página.
import { CASES } from './casos.js';
import { lessonById } from './licoes.js';
import { MODULES } from './curso-modulos.js';
import { countSeen, read, save, saveQuiz } from './curso-progresso.js';
import { BANK, drawExam, drawQuiz, EXAM_SIZE, grade, isPass, PASS, question, QUIZ_SIZE, validPaper } from './curso-prova.js';
import { PATHS } from './site.js';

const root = document.getElementById('course');
const needed = (total) => Math.ceil(total * PASS);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
/** Texto com **negrito** e *itálico*. */
const rich = (text) => text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((part) => {
  if (part.startsWith('**')) return el('strong', { textContent: part.slice(2, -2) });
  if (part.startsWith('*')) return el('em', { textContent: part.slice(1, -1) });
  return part;
});
const bullets = (items) => el('ul', {}, ...items.map((t) => el('li', {}, ...rich(t))));
const link = (href, text, className) => el('a', { href, textContent: text, ...(className && { className }) });
const button = (text, className, onClick) => {
  const b = el('button', { type: 'button', className, textContent: text });
  b.addEventListener('click', onClick);
  return b;
};

function show(title, ...nodes) {
  document.title = `${title} · Curso de constelações familiares`;
  const h1 = el('h1', { textContent: title, tabIndex: -1 });
  root.replaceChildren(h1, ...nodes);
  scrollTo(0, 0);
  return h1;
}

function home() {
  const { quiz, exam, results } = read();
  const passed = MODULES.filter((m) => quiz[m.id] && isPass(quiz[m.id].best, quiz[m.id].total)).length;
  const last = results.at(-1);
  const rows = MODULES.map((m, i) => {
    const q = quiz[m.id];
    const body = el('div', {}, el('h2', { textContent: m.title }), el('p', { textContent: m.line }));
    if (q) body.append(el('p', { className: isPass(q.best, q.total) ? 'done' : 'help', textContent: `Melhor quiz: ${q.best} em ${q.total}` }));
    return el('li', {}, el('a', { href: `#${m.id}`, className: 'module' }, el('span', { className: 'n', textContent: i + 1 }), body));
  });
  return show('Curso de constelações familiares',
    el('p', { className: 'lead', textContent: `Dez módulos para ler ao seu ritmo, com exercícios no campo virtual e um quiz em cada um. No fim, um teste de ${EXAM_SIZE} perguntas.` }),
    el('p', { className: 'help', textContent: `Quizzes passados: ${passed} de ${MODULES.length}. O progresso fica só neste navegador.` }),
    el('ol', { className: 'modules' }, ...rows),
    el('section', { className: 'panel' }, el('h2', { textContent: 'Teste final' }),
      el('p', { textContent: `${EXAM_SIZE} perguntas sorteadas de uma base de ${BANK.length}, em partes iguais por todos os módulos. Cada teste é diferente. Passa com ${needed(EXAM_SIZE)} respostas certas.` }),
      ...(last ? [el('p', { className: 'help', textContent: `Último resultado: ${last.right} em ${last.total}, a ${new Date(last.at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}.` })] : []),
      link('#teste', exam ? 'Continuar o teste' : 'Ir para o teste final', 'primary')),
    el('p', { className: 'help', textContent: 'Este curso dá bases teóricas. Não confere um título profissional e não substitui prática acompanhada nem supervisão. A constelação familiar não substitui cuidados médicos ou psicológicos.' }));
}

function exercises(ids) {
  return el('ul', {}, ...ids.map((id) => {
    const item = lessonById(id) ?? CASES.find((c) => c.id === id);
    return el('li', {}, link(`${PATHS.session}#pratica.p.${id}`, item.title), ` ${item.line}`);
  }));
}

function lesson(m) {
  const at = MODULES.indexOf(m);
  const next = MODULES[at + 1];
  return show(m.title,
    el('p', { className: 'help', textContent: `Módulo ${at + 1} de ${MODULES.length}` }),
    el('p', { className: 'lead', textContent: m.line }),
    el('section', { className: 'panel' }, el('h2', { textContent: 'No fim deste módulo, saberá' }), bullets(m.aims)),
    ...m.sections.map(([title, blocks]) => el('section', {}, el('h2', { textContent: title }),
      ...blocks.map((b) => (typeof b === 'string' ? el('p', {}, ...rich(b)) : bullets(b.list))))),
    el('section', {}, el('h2', { textContent: 'Praticar no campo' }), exercises(m.practice)),
    el('section', {}, el('h2', { textContent: 'Para pensar' }), el('p', { textContent: m.reflect })),
    el('section', { className: 'panel' }, el('h2', { textContent: 'Quiz do módulo' }),
      el('p', { textContent: `${QUIZ_SIZE} perguntas, com a explicação a seguir a cada resposta. Passa com ${needed(QUIZ_SIZE)} certas e pode repetir com outras perguntas.` }),
      link(`#${m.id}/quiz`, 'Fazer o quiz', 'primary')),
    el('section', {}, el('h2', { textContent: 'Fontes e leituras' }),
      el('ul', {}, ...m.sources.map(([name, url]) => el('li', {}, url ? Object.assign(link(url, name), { rel: 'noopener' }) : name)))),
    el('p', {}, next ? link(`#${next.id}`, `Módulo seguinte: ${next.title}`) : link('#teste', 'Ir para o teste final')));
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
const progress = (value, max, label) => {
  const bar = el('progress', { className: 'bar', value, max });
  bar.setAttribute('aria-label', label);
  return bar;
};

function quiz(m) {
  const items = drawQuiz(m.id, read().seenQuiz);
  const answers = [];
  let at = 0;
  const box = el('section', { className: 'panel quiz' });

  function step(focus = true) {
    const item = items[at];
    let chosen = null;
    const set = choices(item, null, (k) => { chosen = k; check.disabled = false; });
    const feedback = el('div', { className: 'feedback' });
    feedback.setAttribute('role', 'status');
    const check = button('Responder', 'primary', () => {
      answers[at] = chosen;
      for (const label of set.querySelectorAll('.choice')) {
        const input = label.querySelector('input');
        input.disabled = true;
        if (input.value === '0') label.classList.add('right');
        else if (input.checked) label.classList.add('wrong');
      }
      feedback.append(el('strong', { textContent: chosen === 0 ? 'Certo.' : `A resposta certa é: ${question(item.id).options[0]}` }),
        el('p', { textContent: question(item.id).why }));
      const go = button(at + 1 < items.length ? 'Pergunta seguinte' : 'Ver o resultado', 'primary', () => {
        at += 1;
        if (at < items.length) step(); else finish();
      });
      check.replaceWith(go);
      go.focus();
    });
    check.disabled = true;
    box.replaceChildren(el('p', { className: 'help', textContent: `Pergunta ${at + 1} de ${items.length}` }),
      progress(at, items.length, 'Perguntas respondidas'), set, feedback, el('div', { className: 'actions' }, check));
    if (focus) set.querySelector('legend').focus();
  }

  function finish() {
    const r = grade(items, answers);
    countSeen('seenQuiz', items);
    saveQuiz(m.id, r.right, r.total);
    const next = MODULES[MODULES.indexOf(m) + 1];
    const title = el('h2', { textContent: r.pass ? 'Passou neste quiz' : 'Ainda não passou neste quiz', tabIndex: -1 });
    box.replaceChildren(title, el('p', { className: 'big', textContent: `${r.right} em ${r.total}` }),
      el('p', { textContent: r.pass ? 'Pode seguir para o próximo passo ou repetir com outras perguntas.' : `São precisas ${needed(r.total)} certas. Releia o módulo e tente de novo: as perguntas mudam.` }),
      el('div', { className: 'actions' },
        r.pass ? link(next ? `#${next.id}` : '#teste', next ? 'Módulo seguinte' : 'Ir para o teste final', 'primary') : link(`#${m.id}`, 'Reler o módulo', 'primary'),
        button('Repetir o quiz', 'plain', route)));
    title.focus();
  }

  const h1 = show(`Quiz: ${m.title}`, box, el('p', {}, link(`#${m.id}`, 'Voltar ao módulo')));
  step(false);
  return h1;
}

function examIntro() {
  const { results } = read();
  const start = button('Começar o teste', 'primary', () => {
    save({ exam: { items: drawExam(read().seenExam), answers: [], at: 0 } });
    route();
  });
  return show('Teste final',
    el('section', { className: 'panel' },
      el('p', { textContent: `${EXAM_SIZE} perguntas, quatro respostas possíveis, uma certa. Passa com ${needed(EXAM_SIZE)} certas.` }),
      bullets(['Pode saltar perguntas, voltar atrás e mudar respostas até entregar.', 'Se fechar a página, continua onde ficou, neste navegador.', 'As correções aparecem no fim. Se repetir, o sorteio muda.']),
      el('p', { className: 'help', textContent: 'Aconselha-se a passar primeiro nos dez quizzes.' }), start),
    ...(results.length ? [el('section', {}, el('h2', { textContent: 'Resultados anteriores' }),
      el('ul', { className: 'scores' }, ...results.slice(-5).reverse().map((r) => el('li', {},
        el('span', { textContent: new Date(r.at).toLocaleString('pt-PT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }),
        el('span', { textContent: `${r.right} em ${r.total}${isPass(r.right, r.total) ? ', passou' : ''}` })))))] : []));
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
      el('div', { className: 'actions' }, link('#', 'Voltar aos módulos', 'primary'), button('Fazer outro teste', 'plain', route))),
    el('section', {}, el('h2', { textContent: 'Por módulo' }),
      el('ul', { className: 'scores' }, ...Object.entries(r.byModule).map(([id, s]) => el('li', {}, link(`#${id}`, name(id)), el('span', { textContent: `${s.right} em ${s.total}` }))))),
    ...(r.wrong.length ? [el('section', {}, el('h2', { textContent: 'O que rever' }),
      el('ul', { className: 'review' }, ...r.wrong.map(({ id, chosen }) => {
        const q = question(id);
        return el('li', {}, el('strong', { textContent: q.text }),
          el('p', { textContent: chosen === null ? 'Ficou sem resposta.' : `Respondeu: ${q.options[chosen]}` }),
          el('p', { textContent: `Certa: ${q.options[0]}` }), el('p', { className: 'help', textContent: q.why }));
      })))] : []));
}

function route() {
  const [id, part] = location.hash.slice(1).split('/');
  const m = MODULES.find((x) => x.id === id);
  if (id === 'teste') return exam();
  if (m) return part === 'quiz' ? quiz(m) : lesson(m);
  return home();
}
route();
addEventListener('hashchange', () => route().focus({ preventScroll: true }));
