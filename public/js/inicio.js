import { COLORS } from './shared.js';
import { token } from './store.js';

const $ = (id) => document.getElementById(id);

if (token.get()) $('open').replaceChildren(Object.assign(document.createElement('a'), { href: '/painel', className: 'primary', textContent: 'Abrir o painel do terapeuta' }));
else fetch('/api/config').then((r) => r.json()).then(({ needsCode }) => {
  $('codeBox').hidden = !needsCode;
  $('code').required = needsCode;
}).catch(() => {});

$('open').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = e.submitter ?? e.target.querySelector('button');
  b.disabled = true;
  $('error').textContent = '';
  try {
    const res = await fetch('/api/entrar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: $('code').value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    token.set(data.token);
    location.href = '/painel';
  } catch (err) {
    $('error').textContent = err instanceof TypeError ? 'Sem ligação ao servidor. Tente de novo.' : err.message;
    b.disabled = false;
  }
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
