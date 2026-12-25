// O separador "Caso" no modo Praticar: história, observação, movimentos e reflexão.
import { fill } from './base.js';
import { situationBody } from './base-ui.js';
import { readField } from './leitura.js';
import { progress, voices } from './pratica.js';

function node(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
}

const DISCLAIMER = 'Vozes simuladas a partir das posições. Uma pessoa real pode sentir outra coisa.';
const voiceRows = (list) => (list.length ? list.flatMap((v) => [node('dt', { textContent: v.name }), node('dd', { textContent: v.text })])
  : [node('dd', { textContent: 'Ainda ninguém entrou no campo.' })]);

const NAMES = {
  triangulo: { a: 'Mãe', b: 'Pai', c: 'Cliente' }, casal: { a: 'Cliente', b: 'Companheiro' },
  interrompido: { a: 'Mãe', c: 'Cliente' }, excluido: { a: 'Tio' }, substituicao: { a: 'Pai', c: 'Cliente' },
  amparo: { a: 'Mãe', c: 'Cliente' }, seguir: { a: 'Cliente', b: 'Avó' }, sintoma: { a: 'Cliente', b: 'Sintoma' },
  trabalho: { a: 'Cliente', b: 'Trabalho' },
};

/** Campo livre: o terapeuta coloca o que quiser e estuda o que o campo mostra. */
export function mountStudy(root, { name = '', note = '', onEdit, onFinish }) {
  const said = node('dl', { className: 'voices' });
  const seen = node('dl', { className: 'voices' });
  const nameInput = node('input', { id: 'studyName', maxLength: 60, value: name, autocomplete: 'off', placeholder: 'Por exemplo: avô ausente' });
  const text = node('textarea', { id: 'reflection', maxLength: 2000, value: note });
  const edited = () => onEdit({ name: nameInput.value.trim(), note: text.value.trim() });
  nameInput.addEventListener('input', edited);
  text.addEventListener('input', edited);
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
      node('p', { className: 'help', textContent: 'O campo e as notas guardam-se sozinhos neste navegador.' }), done));

  let shown = '';
  return {
    revealed: true,
    update(objects) {
      const list = voices(objects);
      const found = readField(objects);
      const now = JSON.stringify([list, found]);
      if (now !== shown) {
        shown = now;
        said.replaceChildren(...voiceRows(list));
        seen.replaceChildren(...(found.length ? found.flatMap((s) => [node('dt', { textContent: s.title }), node('dd', { textContent: s.sees })])
          : [node('dd', { textContent: objects.length ? 'Nenhum padrão conhecido nestas posições. Experimente mudar um lugar ou uma direção.' : 'O campo ainda está vazio.' })]));
      }
      return { done: 0, total: 0, found: found.length };
    },
  };
}

export function mountPractice(root, c, { note = '', onReveal, onFinish }) {
  let revealed = false;
  const said = node('dl', { className: 'voices' });
  const goals = node('ul', { className: 'goals' });
  const step = node('div', { className: 'step' });

  function ask() {
    const hint = node('p', { className: 'hint' });
    hint.setAttribute('role', 'status');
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
    const s = fill(c.dynamic, NAMES[c.dynamic]);
    const text = node('textarea', { id: 'reflection', maxLength: 2000, value: note });
    const done = node('button', { type: 'button', className: 'primary', textContent: 'Concluir a prática' });
    done.addEventListener('click', () => onFinish(text.value.trim()));
    const title = node('h3', { textContent: s.title, tabIndex: -1 });
    step.replaceChildren(
      ...(right ? [node('p', { className: 'right', textContent: 'É essa a leitura proposta.' })] : []),
      title, ...situationBody(s),
      node('h3', { textContent: 'Movimentos a experimentar' }),
      node('p', { className: 'help', textContent: 'É um caminho possível, não o único. Faça um de cada vez e oiça os representantes.' }),
      goals,
      node('h3', { textContent: 'Para fechar' }),
      node('label', { htmlFor: 'reflection', textContent: c.reflect }), text, done,
    );
    onReveal();
    title.focus({ preventScroll: true });
    step.scrollIntoView({ block: 'start' });
  }

  root.replaceChildren(
    node('p', { className: 'law', textContent: `Caso fictício · ${c.level}` }), node('h2', { textContent: c.title }), node('p', { textContent: c.line }),
    node('p', { className: 'story', textContent: c.story }), node('ul', { className: 'facts' }, ...c.facts.map((f) => node('li', { textContent: f }))),
    node('h3', { textContent: 'O que dizem os representantes' }), said,
    node('p', { className: 'help', textContent: DISCLAIMER }), step);
  ask();

  let shown = '';
  return {
    get revealed() { return revealed; },
    /** Atualiza as vozes e os movimentos, sem tocar no que o terapeuta escreve. */
    update(objects) {
      const list = voices(objects);
      const steps = progress(c, objects);
      const now = JSON.stringify([list, steps]);
      if (now !== shown) {
        shown = now;
        said.replaceChildren(...voiceRows(list));
        goals.replaceChildren(...steps.map((g) => node('li', { className: g.done ? 'done' : '' },
          node('span', { className: 'mark', textContent: g.done ? '✓' : '' }), node('span', { textContent: g.text + (g.done ? ' (feito)' : '') }))));
      }
      return { done: steps.filter((g) => g.done).length, total: steps.length };
    },
  };
}
