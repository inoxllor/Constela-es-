import { eur, legal, publicInfo } from './publico.js';
import { COLORS } from './shared.js';

const $ = (id) => document.getElementById(id);

publicInfo().then((info) => {
  legal(info);
  if (!info.open) return;
  $('book').hidden = false;
  if (info.headline) $('headline').textContent = info.headline;
  $('offer').hidden = false;
  $('services').replaceChildren(...info.services.map((s) => {
    const li = document.createElement('li');
    const add = (tag, text, className = '') => li.append(Object.assign(document.createElement(tag), { textContent: text, className }));
    add('h3', s.name);
    add('p', `${s.minutes} minutos · ${eur(s.cents)}`, 'price');
    if (s.text) add('p', s.text);
    li.append(Object.assign(document.createElement('a'), { href: `/marcar#${s.id}`, className: 'plain', textContent: 'Escolher hora' }));
    return li;
  }));
  $('about').hidden = !info.bio;
  $('aboutName').textContent = info.name;
  $('bio').textContent = info.bio;
});

// Demonstração: uma pequena história em quatro momentos, sempre a mesma.
const people = [
  { id: 'filha1', kind: 'menina', label: 'Filha', color: COLORS[1] },
  { id: 'mae001', kind: 'mulher', label: 'Mãe', color: COLORS[0] },
  { id: 'pai001', kind: 'homem', label: 'Pai', color: COLORS[3] },
  { id: 'avo001', kind: 'mulher', label: 'Avó', color: COLORS[4] },
];
const moments = [
  [[0.4, 1.9, 0.3], [-2.2, -0.2, -2.0], [2.3, -0.6, 1.9], [-0.9, -2.9, 3.0]],
  [[0.4, 1.9, 3.0], [-2.0, -0.4, -2.7], [2.0, -0.4, -1.2], [-0.9, -2.6, 0.0]],
  [[0.2, 1.7, 3.1], [-1.1, -0.5, 0.5], [1.2, -0.5, -0.4], [-1.2, -2.3, 0.1]],
  [[0.1, 1.1, 0.0], [-0.8, -0.4, 0.4], [0.9, -0.4, -0.4], [-1.0, -1.9, 0.2]],
];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
try {
  const { createField } = await import('./field.js');
  await document.fonts.load('500 44px "Alegreya Sans"');
  const field = createField($('demo'), { interactive: false, pace: 1.6 });
  field.setView({ theta: 0.35, phi: 0.95 });
  let step = calm ? moments.length - 1 : 0;
  const show = () => {
    people.forEach((p, i) => {
      const [x, z, a] = moments[step][i];
      field.upsert({ ...p, x, z, a, pose: 'pe', field: 0.45 });
    });
  };
  show();
  if (!calm) setInterval(() => { step = (step + 1) % moments.length; show(); }, 3800);
} catch (err) {
  console.warn('Demonstração indisponível:', err);
  $('demo').hidden = true;
}
