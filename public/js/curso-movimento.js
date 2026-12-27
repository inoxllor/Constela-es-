// Um campo em que as figuras passam de uma imagem à seguinte, para se ver o movimento.
import { body, describe, ground, make, nameShift, nameTag, place, readFrame } from './curso-imagem.js';

const TIME = 1400;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, t) => a + (b - a) * t;
/** Roda pelo lado mais curto: de 350 para 10 são 20 graus. */
export const turn = (from, to, t) => from + ((((to - from) % 360) + 540) % 360 - 180) * t;

/** Estado de cada figura entre duas imagens. Quem entra ou sai fica no seu lugar e muda de opacidade. */
export function between(from, to, t) {
  const state = (list) => new Map(list.map((p) => [p.label, { ...p, shift: nameShift(p, list) }]));
  const [a, b] = [state(from), state(to)];
  return [...new Set([...a.keys(), ...b.keys()])].map((label) => {
    const [p, q] = [a.get(label), b.get(label)];
    if (!p) return { ...q, show: t };
    if (!q) return { ...p, show: 1 - t };
    return { ...q, x: mix(p.x, q.x, t), z: mix(p.z, q.z, t), deg: turn(p.deg, q.deg, t), shift: mix(p.shift, q.shift, t), show: 1 };
  });
}

export function stage({ frames, clients }, box) {
  const lists = frames.map(([, people]) => readFrame(people, clients));
  const layer = make('g', {});
  const names = make('g', {});
  const svg = make('svg', { viewBox: box.join(' '), class: 'field', role: 'img' }, ground(box), layer, names);
  const nodes = new Map();
  let at = 0;
  let tick = 0;

  function draw(list) {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.label);
      let n = nodes.get(p.label);
      if (!n) {
        n = { g: make('g', {}), tag: nameTag(p.label), pose: null };
        layer.append(n.g);
        names.append(n.tag);
        nodes.set(p.label, n);
      }
      if (n.pose !== p.pose) { n.g.replaceChildren(...body(p).childNodes); n.pose = p.pose; }
      place(n.g, p);
      n.g.setAttribute('opacity', p.show);
      n.tag.setAttribute('x', p.x);
      n.tag.setAttribute('y', p.z + p.shift);
      n.tag.setAttribute('opacity', p.show);
    }
    for (const [label, n] of nodes) if (!seen.has(label)) { n.g.remove(); n.tag.remove(); nodes.delete(label); }
  }

  function go(i, animate = true) {
    cancelAnimationFrame(tick);
    const [from, to] = [lists[at], lists[i]];
    at = i;
    svg.setAttribute('aria-label', describe(frames[i][1], clients));
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(between(to, to, 1)); return; }
    let start;
    const step = (now) => {
      start ??= now;
      const t = Math.min((now - start) / TIME, 1);
      draw(t < 1 ? between(from, to, ease(t)) : between(to, to, 1));
      if (t < 1 && svg.isConnected) tick = requestAnimationFrame(step);
    };
    tick = requestAnimationFrame(step);
  }
  go(0, false);
  return { svg, go };
}
