// O separador "Caso" no modo Praticar: história, observação, movimentos e reflexão.
import { fill } from './base.js';
import { situationBody } from './base-ui.js';
import { readField } from './leitura.js';
import { clientName, named, progress, voices, withName } from './pratica.js';

function node(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
}

const DISCLAIMER = 'Vozes simuladas a partir das posições. Uma pessoa real pode sentir outra coisa.';
const voiceRows = (list) => (list.length ? list.flatMap((v) => [node('dt', { textContent: v.name }), node('dd', { textContent: v.text })])
  : [node('dd', { textContent: 'Ainda ninguém entrou no campo.' })]);

const WAIT = 'Observe em silêncio. As vozes chegam quando o campo ficar parado dez segundos.';
/** Lista de vozes. No modo silencioso, só aparece depois de uma espera. */
function voiceBox(client = '') {
  const said = node('dl', { className: 'voices' });
  let shown = '';
  return {
    said,
    show(objects, quiet) {
      const list = quiet ? null : voices(objects).map((v) => (client && v.name === client ? { ...v, name: `${client} (cliente)` } : v));
      const now = JSON.stringify(list);
      if (now === shown) return;
      shown = now;
      said.replaceChildren(...(quiet ? [node('dd', { textContent: WAIT })] : voiceRows(list)));
    },
  };
}

const NAMES = {
  triangulo: { a: 'Mãe', b: 'Pai', c: 'Cliente' }, casal: { a: 'Cliente', b: 'Companheiro' },
  interrompido: { a: 'Mãe', c: 'Cliente' }, excluido: { a: 'Tio' }, substituicao: { a: 'Pai', c: 'Cliente' },
  amparo: { a: 'Mãe', c: 'Cliente' }, seguir: { a: 'Cliente', b: 'Avó' }, sintoma: { a: 'Cliente', b: 'Sintoma' },
  trabalho: { a: 'Cliente', b: 'Trabalho' },
};

/** Campo livre: o terapeuta coloca o que quiser e estuda o que o campo mostra. */
export function mountStudy(root, { name = '', note = '', comment = '', onEdit, onFinish }) {
  const { said, show } = voiceBox();
  const seen = node('dl', { className: 'voices' });
  const nameInput = node('input', { id: 'studyName', maxLength: 60, value: name, autocomplete: 'off', placeholder: 'Por exemplo: avô ausente' });
  const text = node('textarea', { id: 'reflection', maxLength: 2000, value: note });
  const edited = () => onEdit({ name: nameInput.value.trim(), note: text.value.trim() });
  nameInput.addEventListener('input', edited);
  text.addEventListener('input', edited);
  const reply = node('textarea', { id: 'comment', maxLength: 2000, value: comment });
  reply.addEventListener('input', () => onEdit({ comment: reply.value.trim() }));
  const done = node('button', { type: 'button', className: 'primary', textContent: 'Fechar o estudo' });
  done.addEventListener('click', onFinish);
  root.replaceChildren(
    node('h2', { textContent: 'Campo livre' }),
    node('p', { textContent: 'Coloque quem quiser, mude lugares e direções, e veja o que se altera.' }),
    node('h3', { textContent: 'Dinâmicas que o campo mostra' }), seen,
    node('h3', { textContent: 'O que dizem os representantes' }), said,
    node('p', { className: 'help', textContent: DISCLAIMER }),
    node('div', { className: 'step' }, node('h3', { textContent: 'O seu estudo' }),
      node('label', { htmlFor: 'studyName', textContent: 'Nome' }), nameInput,
      node('label', { htmlFor: 'reflection', textContent: 'O que observou?' }), text,
      node('p', { className: 'help', textContent: 'O campo e as notas guardam-se sozinhos neste navegador.' }),
      node('details', { open: !!comment }, node('summary', { textContent: 'Comentário de quem acompanha' }),
        node('label', { htmlFor: 'comment', textContent: 'Para o formador ou supervisor. No menu Mais, exporte o estudo, envie o ficheiro e abra-o de volta com o comentário.' }), reply), done));

  let shown = '';
  return {
    revealed: true,
    update(objects, { quiet = false } = {}) {
      show(objects, quiet);
      const found = readField(objects);
      const now = JSON.stringify([quiet, found, objects.length > 0]);
      if (now !== shown) {
        shown = now;
        seen.replaceChildren(...(quiet ? [node('dd', { textContent: 'O que lhe parece? Escreva a sua leitura antes de ver a do campo.' })] : found.length ? found.flatMap((s) => [node('dt', { textContent: s.title }), node('dd', { textContent: s.sees })])
          : [node('dd', { textContent: objects.length ? 'Nenhum padrão conhecido nestas posições. Experimente mudar um lugar ou uma direção.' : 'O campo ainda está vazio.' })]));
      }
      return { done: 0, total: 0, found: found.length };
    },
  };
}

/** Tutorial: um passo de cada vez, reconhecido sozinho quando acontece no campo. */
export function mountLesson(root, lesson, { onStep, onFinish }) {
  const total = lesson.steps.length;
  let at = 0;
  let before = null;
  let done = false;
  let objects = [];
  const count = node('p', { className: 'law' });
  const title = node('h3', { tabIndex: -1 });
  const text = node('p');
  const status = node('p', { className: 'right' });
  status.setAttribute('role', 'status');
  const next = node('button', { type: 'button', className: 'primary' });
  const skip = node('button', { type: 'button', className: 'plain', textContent: 'Saltar este passo' });
  root.replaceChildren(node('h2', { textContent: lesson.title }), node('div', { className: 'step' }, count, title, text, status, next, skip));

  function show() {
    const over = at >= total;
    count.textContent = over ? 'Lição concluída' : `Passo ${at + 1} de ${total}`;
    title.textContent = over ? 'Está feito' : lesson.steps[at][0];
    text.textContent = over ? lesson.end : lesson.steps[at][1];
    status.textContent = done && !over ? 'Feito.' : '';
    next.textContent = over ? 'Concluir a lição' : 'Passo seguinte';
    next.hidden = !over && !done;
    skip.hidden = over || done;
  }
  function advance() {
    if (at >= total) return onFinish('');
    at += 1;
    done = false;
    before = structuredClone(objects);
    show();
    title.focus({ preventScroll: true });
    onStep();
  }
  next.addEventListener('click', advance);
  skip.addEventListener('click', advance);
  show();
  return {
    revealed: true,
    label: () => (at >= total ? 'Lição concluída' : done ? `Passo ${at + 1} feito. Continuar` : `Passo ${at + 1} de ${total}`),
    update(list, view) {
      objects = list;
      before ??= structuredClone(list);
      const was = done;
      if (at < total && !done) done = !!lesson.steps[at][2]({ objects, before, view });
      if (done !== was) show();
      return { done: 0, total: 0, stepDone: done && !was };
    },
  };
}

/**
 * Um caso. Há três formas de o ler: uma dinâmica proposta (dynamic), várias leituras
 * possíveis (readings) ou uma decisão do terapeuta (decision), à partida ou a meio (after).
 */
export function mountPractice(root, plain, { note = '', onReveal, onFinish }) {
  const c = { ...named(plain, plain), people: plain.people };
  let revealed = false;
  let decided = !c.decision;
  const { said, show } = voiceBox(clientName(c));
  const goals = node('ul', { className: 'goals' });
  const step = node('div', { className: 'step' });
  const later = node('div', { className: 'step' });
  const midway = c.decision?.after !== undefined;

  const status = () => { const p = node('p', { className: 'hint' }); p.setAttribute('role', 'status'); return p; };
  const heading = (textContent) => node('h3', { textContent, tabIndex: -1 });
  const settle = (title) => {
    title.focus({ preventScroll: true });
    title.scrollIntoView({ block: 'start' });
  };

  function closing() {
    const text = node('textarea', { id: 'reflection', maxLength: 2000, value: note });
    const done = node('button', { type: 'button', className: 'primary', textContent: 'Concluir a prática' });
    done.addEventListener('click', () => onFinish(text.value.trim()));
    return [node('h3', { textContent: 'Para fechar' }), node('label', { htmlFor: 'reflection', textContent: c.reflect }), text, done];
  }
  const movements = () => (c.goals.length ? [
    node('h3', { textContent: 'Movimentos a experimentar' }),
    node('p', { className: 'help', textContent: 'É um caminho possível, não o único. Faça um de cada vez e oiça os representantes.' }), goals] : []);

  function ask() {
    const hint = status();
    const options = c.options.map(([id, text, why]) => {
      const b = node('button', { type: 'button', className: 'option', textContent: text });
      b.addEventListener('click', () => {
        if (id === c.dynamic) return reveal(true);
        b.disabled = true;
        hint.textContent = why;
        hint.scrollIntoView({ block: 'nearest' });
      });
      return b;
    });
    const skip = node('button', { type: 'button', className: 'plain', textContent: 'Mostrar a leitura' });
    skip.addEventListener('click', () => reveal(false));
    step.replaceChildren(node('h3', { textContent: 'Que dinâmica lhe parece estar aqui?' }), node('div', { className: 'options' }, ...options), hint, skip);
  }

  function reveal(right) {
    revealed = true;
    const s = fill(c.dynamic, named(c, NAMES[c.dynamic]));
    const title = heading(s.title);
    step.replaceChildren(
      ...(right ? [node('p', { className: 'right', textContent: 'É essa a leitura proposta.' })] : []),
      title, ...situationBody(s), ...movements(), ...closing());
    onReveal();
    settle(title);
  }

  /** Várias leituras possíveis: escolhe-se uma e vê-se o que a apoia e o que a contraria. */
  function askReading() {
    step.replaceChildren(node('h3', { textContent: 'Por onde começaria?' }),
      node('p', { className: 'help', textContent: 'Este caso não tem uma resposta certa. Escolha a leitura que testaria primeiro.' }),
      node('div', { className: 'options' }, ...c.readings.map((r) => {
        const b = node('button', { type: 'button', className: 'option', textContent: r.text });
        b.addEventListener('click', () => showReadings(r));
        return b;
      })));
  }
  function showReadings(chosen) {
    revealed = true;
    const title = heading(chosen.text);
    const body = (r) => [
      node('p', {}, node('strong', { textContent: 'Aponta para aqui. ' }), r.for),
      node('p', {}, node('strong', { textContent: 'Pode não ser. ' }), r.against),
      node('p', {}, node('strong', { textContent: 'Para testar, pergunte: ' }), r.ask)];
    step.replaceChildren(node('p', { className: 'right', textContent: 'É uma leitura possível.' }), title, ...body(chosen),
      node('h3', { textContent: 'As outras também são possíveis' }),
      ...c.readings.filter((r) => r !== chosen).map((r) => node('details', { className: 'reading' }, node('summary', { textContent: r.text }), ...body(r))),
      ...movements(), ...closing());
    onReveal();
    settle(title);
  }

  /** O que faz agora? As opções menos seguras explicam-se e deixam tentar outra vez. */
  function askDecision(box) {
    const d = c.decision;
    const hint = status();
    const title = heading(d.ask);
    const options = d.options.map(([text, why, right]) => {
      const b = node('button', { type: 'button', className: 'option', textContent: text });
      b.addEventListener('click', () => {
        if (!right) {
          b.disabled = true;
          hint.textContent = why;
          hint.scrollIntoView({ block: 'nearest' });
          return;
        }
        decided = true;
        revealed = true;
        const good = heading(text);
        box.replaceChildren(node('p', { className: 'right', textContent: 'É o caminho mais seguro.' }), good, node('p', { textContent: why }),
          node('h3', { textContent: 'E depois' }), node('ol', { className: 'facts' }, ...d.then.map((t) => node('li', { textContent: t }))),
          node('p', { className: 'care', textContent: d.care }), ...closing());
        onReveal();
        settle(good);
      });
      return b;
    });
    box.replaceChildren(title, node('p', { textContent: d.scene }), node('div', { className: 'options' }, ...options), hint);
    return title;
  }

  root.replaceChildren(
    node('p', { className: 'law', textContent: `Caso fictício · ${c.level}` }), node('h2', { textContent: c.title }), node('p', { textContent: c.line }),
    node('p', { className: 'story', textContent: c.story }), node('ul', { className: 'facts' }, ...c.facts.map((f) => node('li', { textContent: f }))),
    node('h3', { textContent: 'O que dizem os representantes' }), said,
    node('p', { className: 'help', textContent: DISCLAIMER }), step, later);
  if (midway) step.replaceChildren(...movements());
  else if (c.decision) askDecision(step);
  else if (c.readings) askReading();
  else ask();

  let shown = '';
  let interrupted = false;
  return {
    get revealed() { return revealed; },
    get open() { return midway && !decided; },
    /** Põe à vista a pergunta que interrompeu o caso. O painel tem de estar aberto. */
    showQuestion() { later.scrollIntoView({ block: 'start' }); },
    /** Atualiza as vozes e os movimentos, sem tocar no que o terapeuta escreve. */
    update(objects, { quiet = false } = {}) {
      show(withName(c, objects), quiet);
      const steps = progress(c, objects);
      const now = JSON.stringify(steps);
      if (now !== shown) {
        shown = now;
        goals.replaceChildren(...steps.map((g) => node('li', { className: g.done ? 'done' : '' },
          node('span', { className: 'mark', textContent: g.done ? '✓' : '' }), node('span', { textContent: g.text + (g.done ? ' (feito)' : '') }))));
      }
      const done = steps.filter((g) => g.done).length;
      let stopped = false;
      if (midway && !interrupted && done >= c.decision.after) {
        interrupted = stopped = true;
        askDecision(later);
      }
      return { done, total: steps.length, stopped };
    },
  };
}
