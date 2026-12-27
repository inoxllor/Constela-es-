// Imagens do campo nas lições: vista de cima, com nomes, direção do olhar e o rasto de quem se moveu.
import { KINDS } from './shared.js';

const NS = 'http://www.w3.org/2000/svg';
export const make = (tag, attrs, ...children) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...children);
  return n;
};

/**
 * Pessoas de uma imagem: [nome, figura, x, z, olhar, postura].
 * clients são os nomes de quem traz a questão.
 * O olhar é o nome de outra figura ou um ângulo (0 baixo, 90 direita, 180 cima, 270 esquerda).
 */
export function readFrame(people, clients = []) {
  const list = people.map(([label, kind, x, z, look, pose = 'pe']) => ({ label, kind, x, z, look, pose, person: Boolean(KINDS[kind].person), client: clients.includes(label) }));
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
export function describe(people, clients) {
  return `Campo visto de cima. ${readFrame(people, clients).map((p) => {
    if (!p.person) return `${p.label} está no campo`;
    const name = p.client ? `${p.label} (cliente)` : p.label;
    const look = p.pose === 'baixo' ? 'olha para o chão' : typeof p.look === 'string' ? `olha para ${p.look}` : `olha ${SIDES[Math.round(p.deg / 90) % 4]}`;
    return p.pose === 'deitado' ? `${name}, no chão` : `${name} ${look}`;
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

/** Enquadramento de uma miniatura: só as figuras, na proporção pedida. */
export function thumbBox(people, ratio = 4 / 3) {
  const [x, y, w, h] = frameBoxOf(people, 1.5, 1.5);
  const [W, H] = w / h > ratio ? [w, w / ratio] : [h * ratio, h];
  return [x - (W - w) / 2, y - (H - h) / 2, W, H];
}
function frameBoxOf(people, padX, padZ) {
  const [xs, zs] = [people.map((p) => p[2]), people.map((p) => p[3])];
  const [x, z] = [Math.min(...xs), Math.min(...zs)];
  return [x - padX / 2, z - padZ / 2, Math.max(...xs) - x + padX, Math.max(...zs) - z + padZ];
}

/** Temas, lugares e objetos: um hexágono. */
export const THING = 'M-.18-.32H.18L.37 0L.18 .32H-.18L-.37 0Z';
const male = (kind) => kind === 'homem' || kind === 'menino';
const female = (kind) => kind === 'mulher' || kind === 'menina';
/** Contorno como nos genogramas: homem em quadrado, mulher em círculo, sexo por indicar em losango. */
export function outline(kind, r, attrs) {
  if (male(kind)) return make('rect', { x: -r, y: -r, width: 2 * r, height: 2 * r, ...attrs });
  if (female(kind)) return make('circle', { r, ...attrs });
  return make('path', { d: `M0 ${-1.25 * r}L${1.25 * r} 0L0 ${1.25 * r}L${-1.25 * r} 0Z`, ...attrs });
}
const size = (kind) => (kind === 'bebe' ? 0.2 : kind.startsWith('menin') ? 0.25 : 0.31);

/** O desenho de uma figura, centrado em 0,0. Só roda o que está em .turns; o cliente tem contorno duplo e é amarelo. */
export function body(p) {
  const turns = make('g', { class: 'turns' });
  const g = make('g', {}, turns);
  const fill = KINDS[p.kind].color;
  const tone = p.client ? 'body client' : 'body';
  if (!p.person) g.append(make('path', { d: THING, class: 'body thing' }));
  else if (p.pose === 'deitado') turns.append(make('rect', { x: -0.22, y: -0.55, width: 0.44, height: 1.1, rx: male(p.kind) ? 0.02 : 0.22, fill, class: `${tone} lying` }));
  else {
    const reach = p.pose === 'baixo' ? 0.75 : 1.1;
    const tip = p.client ? 0.74 : 0.62;
    turns.append(make('path', { d: `M-.2 .1L-.36 ${reach}L.36 ${reach}L.2 .1Z`, class: 'gaze' }),
      make('path', { d: `M-.24 .2L0 ${tip}L.24 .2Z`, fill, class: tone }));
    if (p.client) g.append(outline(p.kind, size(p.kind) + 0.13, { class: 'focus' }));
    g.append(outline(p.kind, size(p.kind), { fill, class: tone }));
  }
  return g;
}
/** Põe a figura no seu lugar e vira-lhe o olhar. As formas ficam direitas, para um quadrado não parecer um losango. */
export function place(g, { x, z, deg }) {
  g.setAttribute('transform', `translate(${x} ${z})`);
  g.querySelector('.turns').setAttribute('transform', `rotate(${-deg})`);
}

/** Legenda: só as formas que aparecem nestes exemplos. */
export function legend(examples) {
  const all = examples.flatMap((x) => x.frames.flatMap(([, people]) => readFrame(people, x.clients)));
  const others = all.filter((p) => p.person && !p.client);
  const own = all.filter((p) => p.client);
  const kinds = [['Cliente', own.some((p) => female(p.kind)) && 'mulher', own.some((p) => male(p.kind)) && 'homem'], ['Mulher', others.some((p) => female(p.kind)) && 'mulher'], ['Homem', others.some((p) => male(p.kind)) && 'homem'],
    ['Outra pessoa', others.some((p) => !male(p.kind) && !female(p.kind)) && 'pessoa'], ['Tema, lugar ou objeto', all.some((p) => !p.person) && 'caixa']];
  return kinds.map(([name, ...shapes]) => [name, shapes.filter(Boolean).map((kind) => {
    const g = body({ kind, client: name === 'Cliente', person: KINDS[kind].person, pose: 'pe' });
    g.querySelector('.turns').remove();
    return make('svg', { viewBox: '-.6 -.6 1.2 1.2', class: 'field key', 'aria-hidden': 'true' }, make('rect', { x: -0.6, y: -0.6, width: 1.2, height: 1.2, rx: 0.2, class: 'ground' }), g);
  })]).filter(([, icons]) => icons.length);
}
/** Altura do nome: por baixo da figura, ou por cima quando em baixo há outra. */
export const nameShift = (p, list) => (list.some((o) => o !== p && Math.abs(o.x - p.x) < 0.95 && o.z - p.z > 0.2 && o.z - p.z < 1.25) ? -0.5 : 0.82);
export const nameTag = (label) => {
  const text = make('text', { class: 'name' });
  text.textContent = label;
  return text;
};
export const ground = ([x, y, width, height]) => make('rect', { x, y, width, height, rx: 0.3, class: 'ground' });

/** Miniatura sem nomes, só para enfeitar: o título do módulo já diz o que é. */
export function thumb(people, clients) {
  const box = thumbBox(people);
  const svg = make('svg', { viewBox: box.join(' '), class: 'field thumb', 'aria-hidden': 'true' });
  for (const p of readFrame(people, clients)) {
    const g = body(p);
    place(g, p);
    svg.append(g);
  }
  return svg;
}

export function picture(people, box, clients, before = []) {
  const list = readFrame(people, clients);
  const svg = make('svg', { viewBox: box.join(' '), class: 'field', role: 'img', 'aria-label': describe(people, clients) }, ground(box));
  for (const p of list) {
    const old = before.find((o) => o[0] === p.label);
    if (old && Math.hypot(old[2] - p.x, old[3] - p.z) > 0.35) {
      const mark = p.person ? outline(p.kind, size(p.kind), { class: 'trail' }) : make('circle', { r: 0.3, class: 'trail' });
      mark.setAttribute('transform', `translate(${old[2]} ${old[3]})`);
      svg.append(mark, make('line', { x1: old[2], y1: old[3], x2: p.x, y2: p.z, class: 'trail' }));
    }
  }
  for (const p of list) {
    const g = body(p);
    place(g, p);
    svg.append(g);
  }
  // Os nomes ficam por cima de tudo.
  for (const p of list) {
    const text = nameTag(p.label);
    text.setAttribute('x', p.x);
    text.setAttribute('y', p.z + nameShift(p, list));
    svg.append(text);
  }
  return svg;
}
