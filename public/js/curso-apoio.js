// Glossário e fichas para imprimir.
import { bullets, button, el, link, rich } from './curso-dom.js';
import { reference } from './curso-estudos.js';
import FICHAS from './curso-fichas.js';
import { thumb } from './curso-imagem.js';
import TERMS from './curso-glossario.js';
import { label } from './curso-modulos.js';
import { read } from './curso-progresso.js';

const NS = 'http://www.w3.org/2000/svg';
const simple = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function glossary(modules, show) {
  const rows = [...TERMS].sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([term, text, id]) => {
    const m = modules.find((x) => x.id === id);
    const row = el('div', { className: 'term' }, el('dt', { textContent: term }), el('dd', {}, text, ' ', link(`#${id}`, label(m))));
    row.dataset.find = simple(`${term} ${text}`);
    return row;
  });
  const input = el('input', { type: 'search', id: 'procura', autocomplete: 'off' });
  const status = el('p', { className: 'help' });
  status.setAttribute('role', 'status');
  input.addEventListener('input', () => {
    const want = simple(input.value.trim());
    for (const r of rows) r.hidden = !r.dataset.find.includes(want);
    const n = rows.filter((r) => !r.hidden).length;
    status.textContent = !want ? '' : n ? `${n} ${n === 1 ? 'termo' : 'termos'}` : 'Nenhum termo encontrado. Experimente outra palavra.';
  });
  return show('Glossário', el('p', { className: 'lead', textContent: 'As palavras do curso, explicadas em poucas linhas.' }),
    el('div', { className: 'search' }, el('label', { htmlFor: 'procura', textContent: 'Procurar' }), input, status), el('dl', { className: 'glossary' }, ...rows));
}

function draw(name) {
  const box = el('div', { className: `draw draw-${name}` });
  if (name === 'folha') return box;
  const shapes = name === 'campos'
    ? [['Início', 'M50 4A46 46 0 1 1 49.9 4Z'], ['Fim', 'M50 4A46 46 0 1 1 49.9 4Z']]
    : [['Homem', 'M25 25H75V75H25Z'], ['Mulher', 'M50 22A28 28 0 1 1 49.9 22Z'], ['Sexo por indicar', 'M50 18L82 50L50 82L18 50Z'],
      ['Pessoa em foco', 'M25 25H75V75H25ZM16 16H84V84H16Z'],
      ['Morreu', 'M25 25H75V75H25ZM25 25L75 75M75 25L25 75'], ['Casal', 'M5 30H35V60H5ZM35 45H65M80 30A15 15 0 1 1 79.9 30Z'],
      ['Separação', 'M5 30H35V60H5ZM35 45H65M80 30A15 15 0 1 1 79.9 30ZM45 57L51 33M52 57L58 33'],
      ['Filhos', 'M10 20H90M30 20V50M70 20V50M18 50H42V74H18ZM70 50A12 12 0 1 1 69.9 50Z']];
  for (const [label, d] of shapes) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
    box.append(el('figure', {}, svg, el('figcaption', { textContent: label })));
  }
  return box;
}

const lines = (label, n) => el('div', { className: 'lines' }, ...(label ? [el('p', { textContent: label })] : []), ...Array.from({ length: n }, () => el('div', { className: 'write' })));
function block(b) {
  if (typeof b === 'string') return el('p', {}, ...rich(b));
  if (b.list) return bullets(b.list);
  if (b.study) return reference(b.study);
  if (b.note) return el('p', { className: 'own-note', textContent: b.note });
  if (b.check) return el('ul', { className: 'checks' }, ...b.check.map((t) => el('li', { textContent: t })));
  if (b.lines) return lines(...b.lines);
  if (b.draw) return draw(b.draw);
  const [heads, n] = b.table;
  return el('table', { className: Array.isArray(n) ? 'criteria' : '' }, el('thead', {}, el('tr', {}, ...heads.map((t) => el('th', { textContent: t, scope: 'col' })))),
    el('tbody', {}, ...(Array.isArray(n) ? n : Array(n).fill('')).map((first) => el('tr', {}, ...heads.map((_, i) => el('td', { textContent: i ? '' : first }))))));
}
const coverOf = (m) => { const x = m.examples[m.cover[0]]; return [x.frames[m.cover[1]][1], x.clients]; };
const artOf = (f) => [f.art, ['Cliente']];
const moduleSheet = (m) => ({ id: m.id, cover: coverOf(m), title: m.title, line: `${label(m)}: resumo`, back: [`#${m.id}`, 'Voltar ao módulo'], parts: [
  ['A reter', [{ list: m.sheet.keep }]], ['Perguntas que ajudam', [{ list: m.sheet.ask }]], ['Cuidado', [m.sheet.care]],
  ['Exercício', [{ lines: [m.sheet.task, 6] }]], ['As minhas notas', [...(read().notes[m.id]?.trim() ? [{ note: read().notes[m.id].trim() }] : []), { lines: ['', 5] }]],
] });

function sheet(s, show) {
  const [href, text] = s.back ?? ['#fichas', 'Voltar às fichas'];
  const h1 = show(s.title, el('div', { className: 'sheet-art' }, thumb(...(s.cover ?? artOf(s)))), el('p', { className: 'lead', textContent: s.line }),
    el('div', { className: 'actions noprint' }, button('Imprimir', 'primary', () => print()), link(href, text, 'plain')),
    ...s.parts.map(([title, blocks]) => el('section', {}, ...(title ? [el('h2', { textContent: title })] : []), ...blocks.map(block))),
    el('p', { className: 'help foot', textContent: 'Curso de introdução às constelações familiares. Material de estudo, não substitui supervisão nem cuidados de saúde.' }));
  h1.parentElement.classList.add('sheet');
  return h1;
}

export function sheets(modules, id, show) {
  const own = FICHAS.find((f) => f.id === id);
  const at = modules.findIndex((m) => m.id === id);
  if (own) return sheet(own, show);
  if (at >= 0) return sheet(moduleSheet(modules[at]), show);
  const rows = (items) => el('ul', { className: 'sheets drawn' }, ...items.map(([to, title, line, art]) => el('li', {}, thumb(...art), el('div', {}, link(`#fichas/${to}`, title), el('span', { textContent: line })))));
  return show('Fichas para imprimir',
    el('p', { className: 'lead', textContent: 'Cada ficha cabe numa folha A4. Abra-a e escolha Imprimir, ou guarde-a em PDF.' }),
    ...['Antes', 'Durante', 'Depois'].map((when) => el('section', {}, el('h2', { textContent: `${when} da sessão`.replace('Durante da', 'Durante a') }), rows(FICHAS.filter((f) => f.when === when).map((f) => [f.id, f.title, f.line, artOf(f)])))),
    el('section', {}, el('h2', { textContent: 'Resumos dos módulos' }), rows(modules.map((m) => [m.id, m.title, label(m), coverOf(m)]))));
}
