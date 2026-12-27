// O cartão de um caso ou de uma lição do tutorial, com a miniatura do campo.
import { el } from './curso-dom.js';
import { thumb } from './curso-imagem.js';
import { PATHS } from './site.js';

const ALONE = [['Cliente', 'mulher', 0, 0, 0]];
export const day = (at) => new Date(at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });

export function card(c, past) {
  const text = el('div', {}, el('h3', { textContent: c.title }), el('p', { textContent: c.line }));
  if (past) text.append(el('p', { className: 'state', textContent: `${c.steps ? 'Concluída' : 'Praticado'} a ${day(past.doneAt)}` }));
  const item = el('li', { className: 'case' }, el('a', { href: `${PATHS.session}#pratica.p.${c.id}` }, thumb(c.people.length ? c.people : ALONE, ['Cliente']), text));
  if (past?.note) item.append(el('details', {}, el('summary', { textContent: 'A sua nota' }), el('p', { textContent: past.note })));
  return item;
}
