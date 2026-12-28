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
  entrar: {
    fields: ['email', 'code'], title: 'Entrar', button: 'Entrar no painel',
    text: 'Use o código que recebeu por email ao criar a conta. É a primeira vez? Escolha “Criar conta”.',
  },
  registar: {
    fields: ['email', 'invite'], title: 'Criar conta de terapeuta', button: 'Receber o meu código',
    text: 'Enviamos um código para o seu email. Passa a ser o seu código de entrada. O código de autorização é dado por quem gere este site.',
  },
  recuperar: {
    fields: ['email'], title: 'Recuperar o acesso', button: 'Receber um código novo',
    text: 'Só serve a quem já criou conta. Enviamos um código novo para o email dessa conta. O anterior deixa de servir quando usar o novo.',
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
  $('formText').hidden = false;
  $('info').hidden = !info;
  $('choice').hidden = false;
  for (const b of $('choice').children) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  $('lost').hidden = mode !== 'entrar';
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
        : `Se ${email} já tiver conta, recebe um código novo dentro de momentos. Procure também no correio não solicitado. Se nunca criou conta, não vai receber nada: escolha “Criar conta”.`);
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
