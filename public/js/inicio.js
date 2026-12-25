import { COLORS } from './shared.js';
import { token } from './store.js';

const $ = (id) => document.getElementById(id);

if (token.get()) $('open').replaceChildren(Object.assign(document.createElement('a'), { href: '/painel', className: 'primary', textContent: 'Abrir o painel do terapeuta' }));
else fetch('/api/config').then((r) => r.json()).then(({ needsCode, accounts }) => {
  if (accounts) return show('entrar');
  $('codeBox').hidden = !needsCode;
  $('code').required = needsCode;
}).catch(() => {});

// Com contas: entrar, criar conta e recuperar o código, no mesmo formulário.
const MODES = {
  entrar: { fields: ['email', 'code'], title: 'Entrar', text: '', button: 'Entrar no painel' },
  registar: {
    fields: ['email', 'invite'], title: 'Criar conta de terapeuta', button: 'Receber o meu código',
    text: 'Enviamos um código para o seu email. Passa a ser o seu código de entrada. O código de autorização é dado por quem gere este site.',
  },
  recuperar: {
    fields: ['email'], title: 'Recuperar o acesso', button: 'Receber um código novo',
    text: 'Enviamos um código novo para o email da sua conta. O anterior deixa de servir quando usar o novo.',
  },
};
let mode = null;
function show(next, info = '') {
  mode = next;
  const m = MODES[mode];
  for (const f of ['email', 'invite', 'code']) {
    $(`${f}Box`).hidden = !m.fields.includes(f);
    $(f).required = m.fields.includes(f);
    // Um campo escondido nunca pode impedir o envio do formulário.
    $(f).disabled = !m.fields.includes(f);
  }
  $('formTitle').textContent = m.title;
  $('formText').textContent = m.text;
  $('submit').textContent = m.button;
  $('info').textContent = info;
  $('error').textContent = '';
  $('formTitle').hidden = false;
  $('formText').hidden = !m.text;
  $('info').hidden = !info;
  $('modes').hidden = false;
  for (const b of $('modes').children) b.hidden = b.dataset.mode === mode;
}
for (const b of document.querySelectorAll('[data-mode]')) {
  b.addEventListener('click', () => { show(b.dataset.mode); $(MODES[mode].fields[0]).focus(); });
}

$('open').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = $('submit');
  b.disabled = true;
  $('error').textContent = '';
  try {
    const sending = mode === 'registar' || mode === 'recuperar';
    const res = await fetch(`/api/${mode ?? 'entrar'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: $('email').value, code: $('code').value, invite: $('invite').value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    if (sending) {
      const email = $('email').value.trim();
      show('entrar', mode === 'registar'
        ? `Enviámos um código para ${email}. Se não o vir, procure no correio não solicitado.`
        : `Se ${email} tiver conta, recebe um código novo dentro de momentos. Procure também no correio não solicitado.`);
      $('code').value = '';
      $('code').focus();
      b.disabled = false;
      return;
    }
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
