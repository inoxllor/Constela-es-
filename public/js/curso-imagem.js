// Imagens do campo nas lições: vista de cima, com nomes, direção do olhar e o rasto de quem se moveu.
import { KINDS } from './shared.js';

const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attrs, ...children) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...children);
  return n;
};

/**
 * Pessoas de uma imagem: [nome, figura, x, z, olhar, postura].
 * O olhar é o nome de outra figura ou um ângulo (0 baixo, 90 direita, 180 cima, 270 esquerda).
 */
export function readFrame(people) {
  const list = people.map(([label, kind, x, z, look, pose = 'pe']) => ({ label, kind, x, z, look, pose, person: Boolean(KINDS[kind].person) }));
  for (const p of list) {
    if (typeof p.look === 'number') { p.deg = p.look; continue; }
    const to = list.find((o) => o.label === p.look);
    if (!to || to === p) throw new Error(`Olhar sem destino: ${p.label} para ${p.look}`);
    p.deg = (Math.atan2(to.x - p.x, to.z - p.z) * 180) / Math.PI;
  }
  return list;
}

const SIDES = ['para baixo', 'para a direita', 'para cima', 'para a esquerda'];
/** A mesma imagem em palavras, para quem não a vê. */
export function describe(people) {
  return `Campo visto de cima. ${readFrame(people).map((p) => {
    if (!p.person) return `${p.label} está no campo`;
    const look = p.pose === 'baixo' ? 'olha para o chão' : typeof p.look === 'string' ? `olha para ${p.look}` : `olha ${SIDES[Math.round(p.deg / 90) % 4]}`;
    return p.pose === 'deitado' ? `${p.label}, no chão` : `${p.label} ${look}`;
  }).join('; ')}.`;
}

/** Enquadramento comum a todas as imagens de um exemplo, para se poderem comparar. */
export function frameBox(frames) {
  const all = frames.flatMap(([, people]) => people);
  const [xs, zs] = [all.map((p) => p[2]), all.map((p) => p[3])];
  const w = Math.max(6.6, Math.max(...xs) - Math.min(...xs) + 2.4);
  const h = Math.max(3.8, Math.max(...zs) - Math.min(...zs) + 2.5);
  return [(Math.max(...xs) + Math.min(...xs) - w) / 2, (Math.max(...zs) + Math.min(...zs) - h) / 2 + 0.1, w, h];
}

export function picture(people, box, before = []) {
  const list = readFrame(people);
  const [x, y, w, h] = box;
  const svg = make('svg', { viewBox: box.join(' '), class: 'field', role: 'img', 'aria-label': describe(people) },
    make('rect', { x, y, width: w, height: h, rx: 0.3, class: 'ground' }));
  for (const p of list) {
    const old = before.find((o) => o[0] === p.label);
    if (old && Math.hypot(old[2] - p.x, old[3] - p.z) > 0.35) {
      svg.append(make('circle', { cx: old[2], cy: old[3], r: 0.3, class: 'trail' }), make('line', { x1: old[2], y1: old[3], x2: p.x, y2: p.z, class: 'trail' }));
    }
  }
  for (const p of list) {
    const g = make('g', { transform: `translate(${p.x} ${p.z}) rotate(${-p.deg})` });
    const fill = KINDS[p.kind].color;
    if (!p.person) g.append(make('rect', { x: -0.3, y: -0.3, width: 0.6, height: 0.6, rx: 0.1, fill, class: 'body', transform: `rotate(${p.deg})` }));
    else if (p.pose === 'deitado') g.append(make('rect', { x: -0.22, y: -0.55, width: 0.44, height: 1.1, rx: 0.22, fill, class: 'body lying' }));
    else {
      const reach = p.pose === 'baixo' ? 0.62 : 1.05;
      g.append(make('path', { d: `M-.2 .1L-.36 ${reach}L.36 ${reach}L.2 .1Z`, class: 'gaze' }),
        make('path', { d: 'M-.2 .22L0 .56L.2 .22Z', fill, class: 'body' }),
        make('circle', { r: p.kind === 'bebe' ? 0.22 : p.kind.startsWith('menin') ? 0.26 : 0.32, fill, class: 'body' }));
    }
    svg.append(g);
  }
  // Os nomes ficam por cima de tudo. Passam para o lado de cima quando em baixo há outra figura.
  for (const p of list) {
    const blocked = list.some((o) => o !== p && Math.abs(o.x - p.x) < 0.95 && o.z - p.z > 0.2 && o.z - p.z < 1.25);
    const text = make('text', { x: p.x, y: p.z + (blocked ? -0.5 : 0.82), class: 'name' });
    text.textContent = p.label;
    svg.append(text);
  }
  return svg;
}
