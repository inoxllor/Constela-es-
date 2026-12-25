import { FIELD_RADIUS } from './shared.js';

/** Miniatura do campo, visto de cima. */
export function map(objects) {
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const r = FIELD_RADIUS + 0.55;
  const svg = make('svg', { viewBox: `${-r} ${-r} ${2 * r} ${2 * r}`, class: 'map', 'aria-hidden': 'true' });
  svg.append(make('circle', { r, fill: '#2f5552' }));
  for (const o of objects) {
    const g = make('g', { transform: `translate(${o.x} ${o.z}) rotate(${(-o.a * 180) / Math.PI})` });
    g.append(make('path', { d: 'M0 0L-.55 1.3L.55 1.3Z', fill: '#ffffff66' }), make('circle', { r: 0.42, fill: o.color }));
    svg.append(g);
  }
  return svg;
}
