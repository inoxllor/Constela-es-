import { badge, keepLooking } from './avisos.js';
import { testRelay } from './ligacao.js';
import { map } from './mapa.js';
import { announce } from './som.js';
import {
  allSessions, ask, createSession, exportSession, forgetOldSessions, guestLink, hostPath, importSession, isExpired, removeSession, saveSession, token,
} from './store.js';

const $ = (id) => document.getElementById(id);
const POLL_MS = 6000;
let states = {};
let deleting = null;

const leave = () => { token.clear(); location.replace('/entrar'); };
if (!token.get()) leave();
$('logout').addEventListener('click', leave);

const say = (text) => { $('message').textContent = text; };

/** Corre uma ação do painel e mostra o erro, se houver. */
async function run(fn) {
  say('');
  try { await fn(); } catch (err) {
    if (err.status === 401) return leave();
    say(err instanceof TypeError ? 'Sem ligação ao servidor. Tente de novo.' : err.message);
  }
}

$('new').addEventListener('submit', (e) => {
  e.preventDefault();
  run(async () => { location.href = hostPath(await createSession({ name: $('newName').value.trim() })); });
});
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', () => run(async () => {
  const [file] = $('file').files;
  $('file').value = '';
  if (!file) return;
  const s = await createSession(await importSession(file));
  render();
  say(`“${s.name || 'Sessão sem nome'}” foi importada. Já pode entrar e enviar o convite.`);
}));

$('resume').addEventListener('click', () => { $('resumeNote').textContent = ''; $('resumeDialog').showModal(); });
$('resumeClose').addEventListener('click', () => $('resumeDialog').close());
$('resumeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { objects } = await ask('/api/continuar', { code: $('resumeCode').value });
    location.href = hostPath(await createSession({ name: $('newName').value.trim(), objects }));
  } catch (err) {
    if (err.status === 401) return leave();
    $('resumeNote').textContent = err instanceof TypeError ? 'Sem ligação ao servidor. Tente de novo.' : err.message;
  }
});
if (token.get()) ask('/api/eu').then(async ({ owner, bookings, drafts }) => {
  $('agenda').hidden = !owner;
  $('drafts').hidden = !owner || !drafts;
  if (!owner || !bookings) return;
  const look = async () => badge($('agenda'), (await ask('/api/agenda/avisos')).waiting);
  keepLooking(look);
  await look();
}).catch(() => {});

$('testLink').addEventListener('click', async () => {
  $('testLink').disabled = true;
  $('testNote').textContent = 'A testar. Demora até 15 segundos.';
  try { $('testNote').textContent = await testRelay((await ask('/api/ligacao')).ice); } catch (err) {
    if (err.status === 401) return leave();
    $('testNote').textContent = err instanceof TypeError ? 'Sem ligação ao servidor. Tente de novo.' : err.message;
  }
  $('testLink').disabled = false;
});

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (text, className, onclick) => el('button', { type: 'button', textContent: text, className, onclick });

function describe(s, state) {
  if (s.ended || state?.ended) return ['Terminada', false];
  if (isExpired(s)) return ['O convite expirou', false];
  if (!state) return ['', false];
  if (state.host && state.guest) return ['A decorrer', true];
  if (state.host) return ['Terapeuta na sessão, sem cliente', true];
  if (state.guest) return [`${state.guest.name} está à sua espera na sessão`, true];
  return ['Por iniciar ou em pausa', false];
}

const act = (s, action, pid, part) => run(async () => {
  const { session } = await ask('/api/acao', { id: s.id, key: s.hostKey, action, pid, part });
  states[s.id] = session;
  if (session.expelled) saveSession(s.id, { expelled: session.expelled });
  render();
});

function people(s, state) {
  const box = el('div', { className: 'people' });
  for (const p of state?.waiting ?? []) {
    if (p.group) {
      box.append(el('div', { className: 'person asks' },
        el('span', {}, el('strong', { textContent: p.name }), ' quer entrar no grupo'),
        el('span', {}, button('Recusar', 'plain', () => act(s, 'refuse', p.pid)), button('Só observa', 'plain', () => act(s, 'admit', p.pid, 'obs')),
          button('Representa', 'primary', () => act(s, 'admit', p.pid, 'rep')))));
      continue;
    }
    const admit = button(state.guest ? 'Entram juntos' : 'Autorizar', 'primary', () => act(s, 'admit', p.pid, state.guest ? 'pair' : undefined));
    box.append(el('div', { className: 'person asks' },
      el('span', {}, el('strong', { textContent: p.name }), state.guest ? ` também quer entrar. Autorize só se vier com ${state.guest.name}.` : ' quer entrar'),
      el('span', {}, button('Recusar', 'plain', () => act(s, 'refuse', p.pid)), admit)));
  }
  if (state?.guest) {
    box.append(el('div', { className: 'person' },
      el('span', {}, el('strong', { textContent: state.guest.name }), ' está na sessão'),
      button('Expulsar', 'plain danger', () => act(s, 'expel', state.guest.pid))));
  }
  for (const p of state?.group ?? []) {
    box.append(el('div', { className: 'person' },
      el('span', {}, el('strong', { textContent: p.name }), p.part === 'pair' ? ' está na sessão com o cliente' : p.part === 'rep' ? ' está no grupo e representa' : ' está no grupo e observa'),
      button('Retirar', 'plain danger', () => act(s, 'expel', p.pid))));
  }
  return box;
}

function row(s) {
  const state = states[s.id];
  const closed = s.ended || state?.ended || isExpired(s);
  const [text, live] = describe(s, state);
  const date = new Date(s.savedAt ?? s.created).toLocaleString('pt-PT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const count = s.objects.length === 1 ? '1 representante' : `${s.objects.length} representantes`;
  const buttons = el('div', { className: 'buttons' });
  if (closed) {
    buttons.append(button('Continuar numa sessão nova', 'primary', () => run(async () => {
      location.href = hostPath(await createSession(s));
    })));
  } else {
    buttons.append(
      el('a', { className: 'primary', href: hostPath(s), textContent: 'Entrar' }),
      button('Copiar convite', 'plain', () => run(async () => {
        await navigator.clipboard.writeText(guestLink(s));
        say('Convite copiado. Envie-o só ao seu cliente.');
      })),
    );
  }
  buttons.append(
    button('Exportar', 'plain', () => exportSession(s)),
    button('Apagar', 'plain danger', () => { deleting = s; $('deleteDialog').showModal(); }),
  );
  return el('li', { className: 'session' },
    map(s.objects),
    el('div', {},
      el('h2', { textContent: s.name || 'Sessão sem nome' }),
      el('p', { className: live ? 'state live' : 'state', textContent: text }),
      el('p', { className: 'help', textContent: `${date} · ${count}` })),
    people(s, state), buttons);
}

$('deleteYes').addEventListener('click', () => run(async () => {
  const s = deleting;
  if (!s.ended && !isExpired(s)) await ask('/api/acao', { id: s.id, key: s.hostKey, action: 'end' });
  removeSession(s.id);
  render();
}));

let shown = '';
function render() {
  const list = allSessions();
  // Só redesenha quando algo mudou, para não tirar o foco a quem usa o teclado.
  const now = JSON.stringify([list, list.map((s) => states[s.id])]);
  if (now === shown) return;
  shown = now;
  $('list').replaceChildren(...list.map(row));
  $('none').hidden = list.length > 0;
}

async function poll() {
  try {
    const { sessions } = await ask('/api/estado', { ids: allSessions().filter((s) => !s.ended && !isExpired(s)).map((s) => s.id), away: document.visibilityState !== 'visible' });
    states = sessions;
    announce(Object.values(states).flatMap((x) => x.waiting ?? []));
    render();
  } catch (err) {
    if (err.status === 401) leave();
  }
}

forgetOldSessions();
render();
poll();
setInterval(poll, POLL_MS);
document.addEventListener('visibilitychange', poll);
addEventListener('storage', render);
