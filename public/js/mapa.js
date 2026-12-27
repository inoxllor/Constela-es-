import { roleOf } from './leitura.js';
import { FIELD_RADIUS, KINDS } from './shared.js';

const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attrs, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text) n.textContent = text;
  return n;
};
export const MAP_RADIUS = FIELD_RADIUS + 0.55;

/** Miniatura do campo, visto de cima. Com nomes, serve para comparar imagens. */
export function map(objects, { names = false } = {}) {
  const r = MAP_RADIUS;
  const svg = make('svg', { viewBox: `${-r} ${-r} ${2 * r} ${2 * r}`, class: 'map', 'aria-hidden': 'true' });
  svg.append(make('circle', { r, fill: '#2f5552' }));
  for (const o of objects) {
    const g = make('g', { transform: `translate(${o.x} ${o.z}) rotate(${(-o.a * 180) / Math.PI})` });
    const { person } = KINDS[o.kind];
    if (person && o.pose !== 'deitado') g.append(make('path', { d: o.pose === 'baixo' ? 'M0 0L-.45 .85L.45 .85Z' : 'M0 0L-.55 1.3L.55 1.3Z', fill: '#ffffff66' }));
    if (person && o.pose === 'deitado') g.append(make('rect', { x: -0.3, y: -0.65, width: 0.6, height: 1.3, rx: 0.28, fill: o.color }));
    else if (person) g.append(make('circle', { r: 0.42, fill: o.color }));
    else g.append(make('rect', { x: -0.38, y: -0.38, width: 0.76, height: 0.76, rx: 0.1, fill: o.color }));
    if (person && roleOf(o) === 'cliente') g.append(make('circle', { r: 0.56, fill: 'none', stroke: o.color, 'stroke-width': 0.07 }));
    svg.append(g);
  }
  if (names) {
    for (const o of objects) {
      svg.append(make('text', {
        x: Math.max(-2.7, Math.min(2.7, o.x)), y: o.z + (o.z > 3 ? -0.65 : 0.98), 'text-anchor': 'middle', 'font-size': 0.46, 'font-family': 'Alegreya Sans, sans-serif', 'font-weight': 700,
        fill: '#fff', stroke: '#213f3d', 'stroke-width': 0.12, 'paint-order': 'stroke',
      }, o.label || KINDS[o.kind].name));
    }
  }
  return svg;
}
