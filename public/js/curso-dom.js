// Peças de página partilhadas pelo curso.
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
/** Texto com **negrito** e *itálico*. */
export const rich = (text) => text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((part) => {
  if (part.startsWith('**')) return el('strong', { textContent: part.slice(2, -2) });
  if (part.startsWith('*')) return el('em', { textContent: part.slice(1, -1) });
  return part;
});
export const bullets = (items) => el('ul', {}, ...items.map((t) => el('li', {}, ...rich(t))));
export const link = (href, text, className) => el('a', { href, textContent: text, ...(className && { className }) });
export const button = (text, className, onClick) => {
  const b = el('button', { type: 'button', className, textContent: text });
  b.addEventListener('click', onClick);
  return b;
};
