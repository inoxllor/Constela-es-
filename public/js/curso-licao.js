// As peças de uma lição: texto, frases a dizer, avisos, passos e exemplos com imagens.
import { bullets, button, el, rich } from './curso-dom.js';
import { reference } from './curso-estudos.js';
import { frameBox, legend, picture } from './curso-imagem.js';
import { stage } from './curso-movimento.js';

const WORDS_PER_MINUTE = 200;
const wordsOf = (b) => (typeof b === 'string' ? [b] : Object.values(b).flat(2).filter((t) => typeof t === 'string'));
/** Tempo de leitura da lição, com os exemplos. */
export function minutes(m) {
  const text = [...m.sections.flatMap(([title, blocks]) => [title, ...blocks.flatMap(wordsOf)]),
    ...m.examples.flatMap((x) => [x.story, x.think, x.lesson, ...x.frames.map(([, , t]) => t)])].join(' ');
  return Math.round(text.split(/\s+/).length / WORDS_PER_MINUTE);
}

const items = (list, className, tag = 'ul') => el(tag, { className }, ...list.map((t) => el('li', {}, el('span', {}, ...rich(t)))));
/** Uma frase do cliente e três respostas possíveis. Cada toque diz o efeito dessa resposta. */
export function hear([said, ...answers], onAnswer = () => {}) {
  const why = el('p', { className: 'hear-why' });
  why.setAttribute('role', 'status');
  const options = answers.map(([text, reason, right]) => {
    const b = button(text, 'choice', () => {
      for (const o of options) { o.classList.remove('right', 'wrong'); o.setAttribute('aria-pressed', String(o === b)); }
      b.classList.add(right ? 'right' : 'wrong');
      why.replaceChildren(el('strong', { textContent: right ? 'Boa escolha. ' : 'Experimente outra. ' }), reason);
      onAnswer(Boolean(right));
    });
    b.setAttribute('aria-pressed', 'false');
    return b;
  });
  const all = el('ul', { className: 'hear-print' }, ...answers.map(([text, reason, right]) => el('li', {}, el('strong', { textContent: right ? `${text} (boa escolha) ` : `${text} ` }), reason)));
  const box = el('div', { className: 'hear' }, el('p', { className: 'think', textContent: said }), ...options, why, all);
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', said);
  return box;
}

/** Blocos de uma secção: texto, { list }, { steps }, { avoid }, { say }, { hear }, { study } e { care }. */
export function block(b, explain, onHear) {
  if (typeof b === 'string') return el('p', {}, ...rich(b, explain));
  if (b.steps) return items(b.steps, 'steps', 'ol');
  if (b.avoid) return items(b.avoid, 'avoid');
  if (b.say) return items(b.say, 'say');
  if (b.hear) return hear(b.hear, onHear);
  if (b.study) return reference(b.study);
  if (b.care) return el('div', { className: 'care' }, el('strong', { textContent: 'Atenção' }), el('p', {}, ...rich(b.care)));
  return bullets(b.list, explain);
}

/**
 * Primeiro a história, a imagem de partida e uma pergunta. O resto abre a pedido: a mover num só campo ou tudo lado a lado.
 * Na impressão sai tudo. first junta a explicação de como se leem as imagens.
 */
export function example(x, title, first) {
  const box = frameBox(x.frames);
  const still = el('div', { className: 'frames' }, ...x.frames.map(([name, people, text], i) => el('figure', {},
    picture(people, box, x.clients, x.frames[i - 1]?.[1]), el('figcaption', {}, el('strong', { textContent: name }), el('p', { textContent: text })))));
  const card = el('article', { className: 'example closed' }, title, el('p', { textContent: x.story }));
  if (first) card.append(el('p', { className: 'help', textContent: 'História inventada para estudo. O campo é visto de cima, e o bico de cada figura mostra para onde olha. O tracejado mostra de onde a figura veio.' }));
  const learned = el('p', { className: 'lesson' }, el('strong', { textContent: 'O que se aprende. ' }), x.lesson);
  learned.tabIndex = -1;
  card.append(el('ul', { className: 'legend' }, ...legend([x]).map(([name, icons]) => el('li', {}, ...icons, name))), still,
    el('p', { className: 'think' }, el('strong', { textContent: 'Antes de continuar. ' }), x.think));
  const open = () => card.classList.remove('closed');
  const all = button(x.frames.length > 1 ? 'Mostrar tudo' : 'Mostrar o que se aprende', 'plain', () => { open(); all.remove(); if (x.frames.length > 1) still.children[1].scrollIntoView({ block: 'nearest' }); learned.focus({ preventScroll: true }); });
  card.append(x.frames.length > 1 ? player(x, box, still, all, open) : el('div', { className: 'actions noprint' }, all), learned);
  return card;
}

function player(x, box, still, all, open) {
  const last = x.frames.length - 1;
  let at = 0;
  let field = null;
  const name = el('strong');
  const text = el('p');
  const caption = el('figcaption', {}, name, text);
  caption.setAttribute('role', 'status');
  const view = el('figure', { className: 'stage', hidden: true });
  const step = (i, animate) => {
    at = i;
    field.go(i, animate);
    [name.textContent, , text.textContent] = x.frames[i];
    back.disabled = i === 0;
    play.textContent = i < last ? 'Avançar' : 'Ver de novo';
  };
  const play = button('Ver o movimento', 'primary', () => {
    if (!field) {
      field = stage(x, box);
      view.append(field.svg, caption);
    }
    if (view.hidden) {
      open();
      all.remove();
      view.hidden = false;
      still.classList.add('off');
      back.hidden = close.hidden = false;
      step(0, false);
      step(1);
      // As imagens que saíram podem ter deslocado a página.
      view.scrollIntoView({ block: 'nearest' });
    } else if (at < last) step(at + 1);
    else step(0);
  });
  const back = button('Recuar', 'plain', () => step(at - 1));
  const close = button('Ver todas', 'plain', () => {
    view.hidden = true;
    still.classList.remove('off');
    back.hidden = close.hidden = true;
    play.textContent = 'Ver o movimento';
    play.focus();
  });
  back.hidden = close.hidden = true;
  return el('div', { className: 'player noprint' }, view, el('div', { className: 'actions' }, play, all, back, close));
}
