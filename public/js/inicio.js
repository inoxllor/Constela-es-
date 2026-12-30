import { eur, legal, publicInfo, therapist } from './publico.js';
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
    li.append(Object.assign(document.createElement('a'), { href: `/marcar#${s.id}`, className: 'primary', textContent: 'Escolher hora' }));
    return li;
  }));
  therapist(info);
  $('faqPolicy').hidden = !info.policy;
  $('faqPolicy').textContent = `Condições do terapeuta: ${info.policy}`;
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
// Primeiro a imagem, que chega logo. O campo em movimento pesa mais: só vem depois de a página estar pronta e à vista.
async function animate() {
  const { createField } = await import('./field.js');
  await document.fonts.load('500 44px "Alegreya Sans"');
  const field = createField($('demo'), { interactive: false, pace: 1.6 });
  field.setView({ theta: 0.35, phi: 0.95 });
  let step = 0;
  const show = () => {
    people.forEach((p, i) => {
      const [x, z, a] = moments[step][i];
      field.upsert({ ...p, x, z, a, pose: 'pe', field: 0.45 });
    });
  };
  show();
  setInterval(() => { step = (step + 1) % moments.length; show(); }, 3800);
  setTimeout(() => $('demoBox').classList.add('ready'), 400);
}
const start = () => new IntersectionObserver((entries, seen) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  seen.disconnect();
  animate().catch((err) => console.warn('Demonstração indisponível:', err));
}).observe($('demoBox'));
if (!calm && !navigator.connection?.saveData) {
  const later = () => (globalThis.requestIdleCallback ?? setTimeout)(start);
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
}
