// Consulta da base, igual na sessão e na página de frases.
import { SITUATIONS, THEMES, search } from './base.js';
import { phrases } from './store.js';

function node(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
}
const button = (textContent, className, onclick) => node('button', { type: 'button', textContent, className, onclick });

function quote({ from, to, text }, actions = []) {
  const q = node('blockquote', {}, `“${text}”`);
  const who = [from, to && `${from ? 'para' : 'Para'} ${to}`].filter(Boolean).join(' ');
  if (who) q.prepend(node('cite', { textContent: who }));
  if (actions.length) q.append(node('div', { className: 'own-actions' }, node('span', { textContent: 'Frase sua' }), ...actions));
  return q;
}

/** Conteúdo de uma situação: leitura, caminho, frases da base e do terapeuta. */
export function situationBody(s, own = [], actionsFor = () => []) {
  const out = [node('p', { className: 'law', textContent: s.law }), node('p', { textContent: s.sees })];
  // O aviso vem antes do que se propõe fazer ou dizer.
  if (s.care) out.push(node('p', { className: 'care', textContent: s.care }));
  if (s.path) out.push(node('p', { textContent: s.path }));
  out.push(...s.phrases.map((p) => quote(p)));
  out.push(...own.map((p) => quote(p, actionsFor(p).length ? actionsFor(p) : [node('span')])));
  return out;
}

let serial = 0;

export function mountBase(root, { onChange = () => {} } = {}) {
  const id = `b${++serial}`;
  const query = node('input', { type: 'search', placeholder: 'Procurar: pai, luto, dinheiro…', autocomplete: 'off' });
  query.setAttribute('aria-label', 'Procurar na base');
  const theme = node('select', {}, new Option('Todos os temas', ''), ...THEMES.map((t) => new Option(t, t)));
  theme.setAttribute('aria-label', 'Tema');
  const add = button('Acrescentar frase', 'plain', () => edit({ situation: 'afirmacoes' }));
  const formBox = node('div');
  const results = node('div', { className: 'entries' });
  const open = new Set();

  function edit(p) {
    const field = (name, label, value, max, tag = 'input') => {
      const input = node(tag, { id: `${id}-${name}`, name, value: value ?? '', maxLength: max });
      return [node('label', { htmlFor: input.id, textContent: label }), input];
    };
    const place = node('select', { id: `${id}-situation`, name: 'situation' },
      ...THEMES.map((t) => {
        const g = node('optgroup', { label: t });
        g.append(...SITUATIONS.filter((s) => s.theme === t).map((s) => new Option(s.name, s.id)));
        return g;
      }));
    place.value = p.situation;
    const form = node('form', { className: 'phrase-form' },
      node('h3', { textContent: p.id ? 'Editar frase' : 'Nova frase' }),
      ...field('text', 'Frase', p.text, 300, 'textarea'),
      node('label', { htmlFor: place.id, textContent: 'Situação' }), place,
      ...field('from', 'Quem diz (opcional)', p.from, 40), ...field('to', 'A quem (opcional)', p.to, 40),
      node('div', { className: 'actions' }, node('button', { className: 'primary', textContent: 'Guardar frase' }), button('Cancelar', 'plain', () => formBox.replaceChildren())));
    form.elements.text.required = true;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const saved = phrases.save({ id: p.id, ...Object.fromEntries(new FormData(form)) });
      if (!saved) return;
      formBox.replaceChildren();
      open.add(saved.situation);
      query.value = '';
      theme.value = '';
      render();
      onChange();
    });
    formBox.replaceChildren(form);
    form.elements.text.focus();
    form.scrollIntoView({ block: 'nearest' });
  }

  const actionsFor = (p) => [
    button('Editar', 'plain', () => edit(p)),
    button('Apagar', 'plain danger', (e) => {
      // Segundo toque confirma, sem abrir outra janela por cima da sessão.
      if (e.target.dataset.sure) { phrases.remove(p.id); render(); onChange(); return; }
      e.target.dataset.sure = '1';
      e.target.textContent = 'Apagar mesmo?';
    }),
  ];

  function render() {
    const list = search(query.value, theme.value, phrases.all());
    const searching = !!query.value.trim();
    const entry = (s) => {
      const d = node('details', { open: open.has(s.id) || (searching && list.length <= 3) },
        node('summary', {}, node('strong', { textContent: s.title })),
        ...situationBody(s, s.own, actionsFor));
      d.addEventListener('toggle', () => (d.open ? open.add(s.id) : open.delete(s.id)));
      return d;
    };
    const groups = THEMES.map((t) => [t, list.filter((s) => s.theme === t)]).filter(([, found]) => found.length);
    results.replaceChildren(...groups.flatMap(([t, found]) => [node('h3', { className: 'theme', textContent: t }), ...found.map(entry)]));
    if (!list.length) results.append(node('p', { textContent: 'Nada encontrado. Experimente outra palavra ou outro tema.' }));
  }
  query.addEventListener('input', render);
  theme.addEventListener('change', render);

  root.replaceChildren(node('div', { className: 'base-tools' }, query, theme, add), formBox, results);
  render();
  return { render };
}
