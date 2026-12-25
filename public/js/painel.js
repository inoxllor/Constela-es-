import { FIELD_RADIUS } from './shared.js';
import {
  allSessions, ask, createSession, exportSession, guestLink, hostPath, importSession, isExpired, removeSession, saveSession, token,
} from './store.js';

const $ = (id) => document.getElementById(id);
const POLL_MS = 6000;
let states = {};
let deleting = null;

const leave = () => { token.clear(); location.replace('/'); };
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

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (text, className, onclick) => el('button', { type: 'button', textContent: text, className, onclick });

/** Miniatura do campo, visto de cima. */
function map(objects) {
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

function describe(s, state) {
  if (s.ended || state?.ended) return ['Terminada', false];
  if (isExpired(s)) return ['O convite expirou', false];
  if (!state) return ['', false];
  if (state.host && state.guest) return ['A decorrer', true];
  if (state.host) return ['Terapeuta na sessão, sem cliente', true];
  if (state.guest) return [`${state.guest.name} está à sua espera na sessão`, true];
  return ['Por iniciar ou em pausa', false];
}

const act = (s, action, pid) => run(async () => {
  const { session } = await ask('/api/acao', { id: s.id, key: s.hostKey, action, pid });
  states[s.id] = session;
  if (session.expelled) saveSession(s.id, { expelled: session.expelled });
  render();
});

function people(s, state) {
  const box = el('div', { className: 'people' });
  for (const p of state?.waiting ?? []) {
    const admit = button('Autorizar', 'primary', () => act(s, 'admit', p.pid));
    admit.disabled = !!state.guest;
    if (state.guest) admit.title = 'Só pode estar um cliente de cada vez na sessão.';
    box.append(el('div', { className: 'person asks' },
      el('span', {}, el('strong', { textContent: p.name }), ' quer entrar'),
      el('span', {}, button('Recusar', 'plain', () => act(s, 'refuse', p.pid)), admit)));
  }
  if (state?.guest) {
    box.append(el('div', { className: 'person' },
      el('span', {}, el('strong', { textContent: state.guest.name }), ' está na sessão'),
      button('Expulsar', 'plain danger', () => act(s, 'expel', state.guest.pid))));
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
  if (document.visibilityState !== 'visible') return;
  try {
    const { sessions } = await ask('/api/estado', { ids: allSessions().filter((s) => !s.ended && !isExpired(s)).map((s) => s.id) });
    states = sessions;
    render();
  } catch (err) {
    if (err.status === 401) leave();
  }
}

render();
poll();
setInterval(poll, POLL_MS);
document.addEventListener('visibilitychange', poll);
addEventListener('storage', render);
