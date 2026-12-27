import { createField } from './field.js';
import { connect } from './net.js';
import { connectLocal } from './local.js';
import { caseById, startObjects } from './casos.js';
import { lessonById } from './licoes.js';
import { voice } from './pratica.js';
import { mountLesson, mountPractice, mountStudy } from './pratica-ui.js';
import { appName, cleanCallUrl } from './chamada-externa.js';
import { createChat } from './chat.js';
import { createCall } from './call.js';
import { createMedia } from './media.js';
import { download, exportSession, importSession, phrases, practice, readSession, saveSession, studies, token } from './store.js';
import { fill } from './base.js';
import { mountBase, situationBody } from './base-ui.js';
import { compass, readField } from './leitura.js';
import { PATHS, PRACTICE_ONLY } from './site.js';
import { COLORS, COLOR_NAMES, KINDS, PRESETS } from './shared.js';

const $ = (id) => document.getElementById(id);
const [sessionId, roleCode, key] = location.hash.slice(1).split('.');
// Praticar: o terapeuta sozinho com o campo. Não há servidor, chamada nem sessão guardada.
const practising = sessionId === 'pratica' && roleCode === 'p';
const lesson = practising ? lessonById(key) : null;
const practiceCase = practising ? lesson ?? caseById(key) : null;
const role = practising ? 'host' : { t: 'host', c: 'guest' }[roleCode];
const isHost = role === 'host';
const peerWord = isHost ? 'cliente' : 'terapeuta';
const sid = Math.random().toString(36).slice(2, 12);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

// Permite ao cliente recarregar a página sem voltar a pedir autorização.
const passKey = `entrada:${sessionId}`;
function readPass() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(passKey));
    if (saved?.pass) return saved;
  } catch { /* começa de novo */ }
  return { pass: newId() + newId(), ticket: '' };
}
const entry = isHost ? {} : readPass();

let net = null;
let field = null;
let online = false;
let guestCanMove = true;
let canUndo = false;
let peer = null;
let guestLink = '';
let guestPid = null;
let invited = false;
let myName = '';
let wakeLock = null;

const canMove = () => online && (isHost || guestCanMove);

// ---------- Entrada ----------

const media = createMedia((kind, track) => {
  call?.setTrack(kind, track);
  for (const el of [$('lobbyVideo'), $('selfVideo')]) el.srcObject = media.preview;
  showMedia();
  if (online) net.send({ t: 'media', mic: media.has('audio'), cam: media.has('video') });
});

function showMedia() {
  for (const [kind, name] of [['audio', 'microfone'], ['video', 'câmara']]) {
    const on = media.has(kind);
    for (const b of document.querySelectorAll(`[data-media="${kind}"]`)) {
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', `${on ? 'Desligar' : 'Ligar'} ${name}`);
    }
  }
  document.body.classList.toggle('self-cam', media.has('video'));
}

async function toggleMedia(kind) {
  if (media.has(kind)) return media.turnOff(kind);
  if (await media.turnOn(kind)) return;
  const what = kind === 'audio' ? 'o microfone' : 'a câmara';
  const text = `Não foi possível usar ${what}. Autorize o acesso nas definições do navegador, junto ao endereço da página.`;
  if ($('lobby').hidden) toast(text);
  else $('lobbyNote').textContent = text;
}

for (const b of document.querySelectorAll('[data-media]')) b.addEventListener('click', () => toggleMedia(b.dataset.media));

function showNotice(title, text) {
  $('lobby').hidden = true;
  $('session').hidden = true;
  $('waitRoom').hidden = true;
  $('notice').hidden = false;
  if (isHost) Object.assign($('noticeLink'), { href: PATHS.panel, textContent: PRACTICE_ONLY ? 'Voltar à prática' : 'Ir para o painel' });
  $('noticeTitle').textContent = title;
  $('noticeText').textContent = text;
}

if (practising) {
  document.body.dataset.role = role;
  document.body.classList.add('practice');
  document.title = `${practiceCase?.title ?? 'Campo livre'} · Praticar`;
  if (!PRACTICE_ONLY && !token.get()) location.replace('/entrar');
  else enter();
} else if (PRACTICE_ONLY) {
  location.replace(PATHS.practice);
} else if (!sessionId || !role || !key) {
  showNotice('Esta ligação está incompleta', 'Abra a ligação do convite tal como a recebeu, ou peça outra ao seu terapeuta.');
} else {
  $('lobbyTitle').textContent = isHost ? 'A sua sessão está pronta' : 'A sua sessão vai começar';
  $('lobbyText').textContent = isHost
    ? 'Confirme a câmara e o microfone. Quando o cliente abrir o convite, é avisado e decide se o deixa entrar.'
    : 'Confirme a câmara e o microfone antes de entrar. Procure um lugar sossegado, sem interrupções.';
  $('nameHelp').textContent = `É o nome que o ${peerWord} vai ver.`;
  document.body.dataset.role = role;
  $('lobby').hidden = false;
  showMedia();
}

$('lobbyForm').addEventListener('submit', (e) => {
  e.preventDefault();
  myName = $('name').value.trim() || (isHost ? 'Terapeuta' : 'Cliente');
  enter();
});

async function enter() {
  await document.fonts.load('500 44px "Alegreya Sans"').catch(() => {});
  $('lobby').hidden = true;
  $('session').hidden = false;
  try {
    field = createField($('field'), {
      canMove,
      onSelect(id) {
        net?.send({ t: 'sel', id });
        renderPanel();
      },
      onRelease: renderPanel,
      onChange: sendPatch,
      onPlace: place,
      onLookEnd: renderView,
    });
    measure();
    addEventListener('resize', measure);
  } catch (err) {
    console.error(err);
    return void showNotice('Este navegador não consegue mostrar o campo', 'Experimente com o Chrome, o Safari ou o Firefox atualizados.');
  }
  if (practising) {
    startPractice();
    return keepAwake();
  }
  net = connect({
    hello: () => ({ id: sessionId, role, key, sid, name: myName, ...entry, mic: media.has('audio'), cam: media.has('video') }),
    onMessage,
    onStatus(ok) {
      online = ok;
      renderStatus();
      renderControls();
    },
    onClosed(reason) {
      leave();
      const texts = {
        ended: ['A sessão terminou', isHost
          ? 'O campo ficou guardado no seu painel. Pode exportá-lo ou continuar noutro dia.'
          : 'Reserve um momento para si antes de voltar ao dia.'],
        refused: ['O terapeuta não autorizou a entrada', 'Se achar que foi engano, fale com o seu terapeuta e abra o convite outra vez.'],
        expelled: ['Já não está nesta sessão', 'O terapeuta terminou a sua participação. Se precisar de voltar, fale primeiro com ele.'],
        full: ['Há demasiados pedidos de entrada', 'Espere um pouco e abra o convite outra vez.'],
        replaced: ['A sessão continua noutro separador', 'Esta ligação foi aberta noutro separador ou aparelho. Pode fechar esta página.'],
        expired: ['Este convite já expirou', 'Os convites duram 30 dias. É preciso abrir uma sessão nova.'],
        invalid: ['Este convite não é válido', 'Confirme se copiou a ligação completa ou peça outra ao seu terapeuta.'],
      };
      if (reason === 'expelled' || reason === 'refused') sessionStorage.removeItem(passKey);
      showNotice(...(texts[reason] ?? texts.invalid));
    },
  });
  keepAwake();
}

function leave() {
  net?.stop();
  call.stop();
  media.stop();
  field?.stop();
  wakeLock?.release().catch(() => {});
  online = false;
}

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* opcional */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && online) keepAwake();
});

// ---------- Chamada ----------

let callState = 'none';
let callFailures = 0;
const call = createCall({
  isHost,
  send: (d) => net?.send({ t: 'sig', d }),
  onRemote(stream) {
    const v = $('peerVideo');
    if (v.srcObject !== stream) v.srcObject = stream;
    if (stream) v.play().catch(() => { $('unmute').hidden = false; });
  },
  onState(s, failures) {
    callState = s;
    callFailures = failures;
    renderPeer();
  },
});
$('unmute').addEventListener('click', () => {
  $('peerVideo').play();
  $('unmute').hidden = true;
});

function renderPeer() {
  const live = !!peer && callState === 'connected';
  document.body.classList.toggle('peer-here', !!peer);
  document.body.classList.toggle('peer-cam', live && peer.cam);
  $('peerName').textContent = peer?.name ?? '';
  $('peerMuted').hidden = !peer || peer.mic;
  const elsewhere = outside && !(live && peer.cam);
  $('outsideOpen').hidden = !elsewhere;
  document.body.classList.toggle('call-elsewhere', !!elsewhere);
  $('peerText').textContent = elsewhere
    ? appName(outside)
    : !peer
    ? `À espera do ${peerWord}`
    : callFailures >= 2 && !live
      ? `O vídeo não passa nesta rede. ${isHost ? 'Use o chat ou outra app, no menu Mais.' : 'Use o chat para falar com o terapeuta.'}`
      : !live ? 'A ligar o vídeo…' : 'Câmara desligada';
}

// ---------- Quando o som ou o vídeo falham ----------

const chat = createChat({
  role,
  send: (text) => online && net.send({ t: 'chat', text }),
  onToggle: () => measure(),
  onNews: (m) => toast(`${m.name}: ${m.text.length > 90 ? `${m.text.slice(0, 90)}…` : m.text}`),
  onFail: () => toast('Sem ligação. A mensagem ficou por enviar: tente de novo dentro de momentos.'),
});
$('chatOpen').addEventListener('click', () => {
  const open = $('chat').hidden;
  closeSheets();
  if (innerWidth < 800) showHints(false);
  field.select(null);
  stopPlacing();
  chat.show(open);
  if (open) $('chatText').focus();
});

/** Ligação da chamada noutra app. O microfone fica livre para ela. */
let outside = null;
function setOutside(url) {
  // O endereço volta a ser verificado aqui, antes de aparecer como ligação.
  const next = url ? cleanCallUrl(url) : null;
  if (next === outside) return;
  outside = next;
  if (next) {
    media.turnOff('audio');
    media.turnOff('video');
    $('outsideOpen').href = next;
    toast(`A chamada passou para o ${appName(next)}. Toque em “Abrir chamada” e volte a esta página para ver o campo.`);
  } else toast('A chamada voltou a esta página. Ligue o microfone e a câmara.');
  if (isHost) store({ outside });
  renderPeer();
}
$('outside').addEventListener('click', () => {
  closeSheets();
  $('outsideUrl').value = outside ?? '';
  $('outsideNote').textContent = '';
  $('outsideStop').hidden = !outside;
  $('outsideDialog').showModal();
});
$('outsideYes').addEventListener('click', () => {
  const url = cleanCallUrl($('outsideUrl').value);
  if (!url) $('outsideNote').textContent = 'Cole a ligação completa da chamada, a começar por https://';
  else if (!net.send({ t: 'outside', url })) $('outsideNote').textContent = 'Sem ligação ao servidor. Tente de novo dentro de momentos.';
  else $('outsideDialog').close();
});
$('outsideUrl').addEventListener('input', () => { $('outsideNote').textContent = ''; });
$('outsideStop').addEventListener('click', () => {
  if (net.send({ t: 'outside', url: null })) $('outsideDialog').close();
  else $('outsideNote').textContent = 'Sem ligação ao servidor. Tente de novo dentro de momentos.';
});

// ---------- Mensagens ----------

let counter = 0;
const lastSent = new Map();

function onMessage(m) {
  switch (m.t) {
    case 'waiting':
      $('waitRoom').hidden = false;
      $('session').hidden = true;
      $('offline').hidden = true;
      break;
    case 'welcome': {
      $('waitRoom').hidden = true;
      $('session').hidden = false;
      call.setIce(m.ice);
      if (m.ticket) {
        entry.ticket = m.ticket;
        try { sessionStorage.setItem(passKey, JSON.stringify(entry)); } catch { /* sem armazenamento */ }
      }
      if (m.guestPath) {
        guestLink = location.origin + m.guestPath;
        store({ hostKey: key, guestKey: m.guestPath.split('.').at(-1), ended: false });
      }
      const saved = isHost && m.fresh && !practising ? readSession(sessionId) : null;
      applyState(saved ? { ...m, objects: saved.objects, guestCanMove: saved.guestCanMove !== false } : m);
      if (saved) net.send({ t: 'restore', objects: saved.objects, guestCanMove: saved.guestCanMove, expelled: saved.expelled, outside: saved.outside });
      else setOutside(m.outside);
      chat.history(m.chat);
      setPeer(m.peer);
      net.send({ t: 'media', mic: media.has('audio'), cam: media.has('video') });
      if (isHost && !m.peer && !invited && !practising) openInvite();
      break;
    }
    case 'state': applyState(m); break;
    case 'add': field.upsert(m.obj); canUndo = true; changed(); break;
    case 'del': field.remove(m.id); canUndo = true; changed(); break;
    case 'upd': {
      canUndo = true;
      const obj = field.get(m.id);
      const old = m.by === sid && m.n !== lastSent.get(m.id);
      if (obj && !old && field.dragging() !== m.id) {
        field.upsert({ ...obj, ...m.p });
        if (m.by !== sid && field.selected() === m.id) renderPanel();
      }
      changed();
      break;
    }
    case 'sel': field.setPeerSelection(m.id); break;
    case 'peer': setPeer(m.peer); break;
    case 'media': if (peer) Object.assign(peer, { mic: m.mic, cam: m.cam }); renderPeer(); break;
    case 'chat': chat.add(m.msg, true); break;
    case 'outside': setOutside(m.url); break;
    case 'sig': call.receive(m.d); break;
    case 'people': renderPeople(m); break;
    case 'ended': if (isHost) { save(); store({ ended: true }); } break;
  }
}

function applyState(m) {
  const before = guestCanMove;
  guestCanMove = m.guestCanMove;
  canUndo = m.canUndo;
  field.setObjects(m.objects);
  if (!isHost && before !== guestCanMove) {
    toast(guestCanMove ? 'Já pode mover os representantes.' : 'O terapeuta ficou a conduzir o campo.');
    if (!guestCanMove) stopPlacing();
  }
  changed();
  renderPanel();
}

function setPeer(next) {
  const arrived = next && next.sid !== peer?.sid;
  const left = peer && !next;
  if (left) toast(`${peer.name} saiu da sessão.`);
  peer = next;
  if (arrived) {
    toast(`${peer.name} entrou na sessão.`);
    if ($('inviteDialog').open) $('inviteDialog').close();
    net.send({ t: 'sel', id: field.selected() });
  }
  field.setPeerSelection(next?.sel ?? null);
  call.setPeer(next);
  renderPeer();
}

// O terapeuta guarda o campo neste aparelho: aparece no painel e repõe a sessão
// se o servidor reiniciar a meio.
let saveTimer;
function keep(patch) {
  if (practising) {
    // Um campo livre só passa a estudo guardado quando tem alguma coisa.
    if (!practiceCase && (studies.get(key) || patch.objects?.length || patch.name || patch.note)) {
      const { objects, name, note } = patch;
      studies.save(key, Object.fromEntries(Object.entries({ objects, name, note }).filter(([, v]) => v !== undefined)));
    }
  } else saveSession(sessionId, patch);
}
function store(patch) {
  try { keep(patch); } catch { toast('Este aparelho não tem espaço para guardar a sessão. Exporte-a no menu Mais.'); }
}
function save() {
  clearTimeout(saveTimer);
  store({ objects: field.list(), guestCanMove, savedAt: Date.now() });
}

// ---------- Quem entra e quem sai ----------

function renderPeople({ waiting, guest, expelled }) {
  store({ expelled });
  guestPid = guest?.pid ?? null;
  if (waiting.length && $('inviteDialog').open) $('inviteDialog').close();
  $('knock').hidden = !waiting.length;
  $('knock').replaceChildren(...waiting.map((p) => {
    const row = document.createElement('div');
    const text = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = p.name;
    text.append(name, guest ? ' quer entrar, mas já há um cliente na sessão' : ' quer entrar');
    const make = (label, className, t) => {
      const b = document.createElement('button');
      Object.assign(b, { type: 'button', textContent: label, className, onclick: () => net.send({ t, pid: p.pid }) });
      return b;
    };
    const yes = make('Autorizar', 'primary', 'admit');
    yes.disabled = !!guest;
    row.append(text, make('Recusar', 'plain', 'refuse'), yes);
    return row;
  }));
  renderControls();
}
function changed() {
  renderControls();
  if (!isHost) return;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(renderHints, 500);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 400);
}

// ---------- Edição ----------

const SEND_MS = 50;
const queued = new Map();
let sendTimer = null;

function sendPatch(id, patch, last = true) {
  queued.set(id, { ...queued.get(id), ...patch });
  if (last) return flushPatches();
  sendTimer ??= setTimeout(flushPatches, SEND_MS);
}
function flushPatches() {
  clearTimeout(sendTimer);
  sendTimer = null;
  for (const [id, p] of queued) {
    lastSent.set(id, ++counter);
    net.send({ t: 'upd', id, p, n: counter });
  }
  queued.clear();
}

function edit(patch, last = true) {
  const id = field.selected();
  const obj = field.get(id);
  if (!obj || !canMove()) return;
  field.upsert({ ...obj, ...patch });
  sendPatch(id, patch, last);
}

let placing = null;
function startPlacing(label, kind) {
  placing = { label, kind, color: KINDS[kind].color };
  field.setPlacing(placing);
  closeSheets();
  $('placeText').textContent = `Toque no campo para colocar ${label || KINDS[kind].name}. Arraste para escolher a direção.`;
  $('placeBar').hidden = false;
}
function stopPlacing() {
  placing = null;
  field.setPlacing(null);
  $('placeBar').hidden = true;
}
function place(at) {
  const obj = { id: newId(), pose: 'pe', field: 0.5, ...placing, ...at };
  stopPlacing();
  if (!net.send({ t: 'add', obj })) return;
  field.upsert(obj);
  field.select(obj.id);
}
$('placeCancel').addEventListener('click', stopPlacing);

// ---------- Painel "Colocar" ----------

const ICONS = {
  mulher: '<circle cx="12" cy="6" r="3.2"/><path d="M12 10c-2 0-3 2-4 5l-2 6h12l-2-6c-1-3-2-5-4-5z"/>',
  homem: '<circle cx="12" cy="6" r="3.2"/><path d="M8 11h8l-.6 10H8.6z"/>',
  menina: '<circle cx="12" cy="10" r="2.8"/><path d="M12 13.5c-1.6 0-2.4 1.5-3 3.5l-1.3 4h8.6L15 17c-.6-2-1.4-3.5-3-3.5z"/>',
  menino: '<circle cx="12" cy="10" r="2.8"/><path d="M9.2 14.2h5.6l-.4 6.8H9.6z"/>',
  bebe: '<circle cx="12" cy="11.5" r="2.6"/><path d="M8.5 21c0-4 1.2-6 3.5-6s3.5 2 3.5 6z"/>',
  pessoa: '<circle cx="12" cy="6" r="3.2"/><path d="M7.5 21c0-6 1.5-11 4.5-11s4.5 5 4.5 11z"/>',
  pedra: '<path d="M4 18l2-7 6-3 6 3 2.5 7-4 2H7z"/>',
  esfera: '<circle cx="12" cy="13" r="7"/>',
  vela: '<path d="M9 21V11h6v10zM12 3c1.8 2 1.8 4.5 0 5.5-1.8-1-1.8-3.5 0-5.5z"/>',
  casa: '<path d="M3.5 12L12 5l8.5 7H18v9H6v-9z"/>',
  arvore: '<path d="M11 21v-5.2A5.6 5.6 0 1 1 13 15.8V21z"/>',
  caixa: '<path d="M4 9h16v3H4zM5.5 13h13v7h-13z"/>',
};
const icon = (kind) => {
  const span = document.createElement('span');
  span.className = 'fig';
  span.style.color = KINDS[kind].color;
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[kind]}</svg>`;
  return span;
};
const button = (text, kind) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(icon(kind), text);
  return b;
};

for (const group of PRESETS) {
  const h = document.createElement('h3');
  h.textContent = group.title;
  const box = document.createElement('div');
  box.className = 'choices';
  for (const [label, kind] of group.items) {
    const b = button(label, kind);
    b.addEventListener('click', () => startPlacing(label, kind));
    box.append(b);
  }
  $('presets').append(h, box);
}
for (const [kind, { name }] of Object.entries(KINDS)) {
  const b = button(name, kind);
  b.addEventListener('click', () => {
    startPlacing($('customName').value.trim(), kind);
    $('customName').value = '';
  });
  $('kinds').append(b);
}

// ---------- Painel do representante ----------

COLORS.forEach((c, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.setProperty('--c', c);
  b.setAttribute('aria-label', COLOR_NAMES[i]);
  b.dataset.color = c;
  b.addEventListener('click', () => { edit({ color: c }); renderPanel(); });
  $('colors').append(b);
});
for (const b of $('poses').children) b.addEventListener('click', () => { edit({ pose: b.dataset.pose }); renderPanel(); });
$('label').addEventListener('input', (e) => edit({ label: e.target.value }, false));
$('label').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('fieldSize').addEventListener('input', (e) => edit({ field: Number(e.target.value) / 100 }, false));
const turn = (deg) => {
  edit({ a: field.get(field.selected()).a + (deg * Math.PI) / 180 });
  renderPanel();
};
$('turnLeft').addEventListener('click', () => turn(-15));
$('turnRight').addEventListener('click', () => turn(15));
$('deselect').addEventListener('click', () => field.select(null));
$('remove').addEventListener('click', removeSelected);
$('lookFrom').addEventListener('click', () => { field.lookFrom(field.selected()); renderView(); });
$('lookBack').addEventListener('click', () => { field.lookFrom(null); });

function removeSelected() {
  const id = field.selected();
  if (!id || !canMove()) return;
  net.send({ t: 'del', id });
  field.remove(id);
}

/** O campo ajusta-se ao espaço entre os vídeos e a barra, ou as sugestões no telemóvel. */
function measure() {
  const wide = innerWidth >= 800;
  field?.setInsets({
    top: wide ? 40 : $('videos').offsetHeight + 24,
    bottom: document.querySelector('.dock').offsetHeight + 24 + (wide ? 0 : Math.max(...[$('hints'), $('chat')].map((s) => (s.hidden ? 0 : s.offsetHeight + 8)))),
  });
}

/** No telemóvel, sobe o campo para o painel aberto não o tapar. */
function updateLift() {
  field.setLift(!$('panel').hidden && innerWidth < 800 ? ($('panel').offsetHeight + 8) / 2 : 0);
}

function renderPanel() {
  if (!field) return;
  const obj = field.get(field.selected());
  // Durante um arrasto o painel fica escondido, para o campo estar à vista.
  $('panel').hidden = !obj || !!field.looking() || !!field.dragging();
  updateLift();
  if (!obj) return;
  closeSheets();
  if (practising) {
    const text = voice(obj, field.list());
    $('voice').hidden = !text;
    $('voice').textContent = `“${text}”`;
  }
  if (document.activeElement !== $('label')) $('label').value = obj.label;
  $('label').placeholder = KINDS[obj.kind].name;
  const point = compass(obj.a);
  $('heading').textContent = point.short;
  $('heading').setAttribute('aria-label', `Virado para ${point.name}`);
  $('fieldSize').value = Math.round(obj.field * 100);
  $('poses').hidden = !KINDS[obj.kind].person;
  for (const b of $('poses').children) b.setAttribute('aria-pressed', String(b.dataset.pose === obj.pose));
  for (const b of $('colors').children) b.setAttribute('aria-pressed', String(b.dataset.color === obj.color));
  const locked = !canMove();
  for (const el of $('panel').querySelectorAll('[data-edit] button, [data-edit] input, button[data-edit], input[data-edit]')) el.disabled = locked;
}

function renderView() {
  const id = field.looking();
  $('lookBar').hidden = !id;
  if (isHost) renderHints();
  if (id) {
    const o = field.get(id);
    $('lookText').textContent = `Está a ver a partir de ${o.label || KINDS[o.kind].name}. Arraste para olhar à volta.`;
  }
  renderPanel();
}

// ---------- Sugestões (só para o terapeuta) ----------

let hintTimer;
let hintsShown = '';

function showHints(open) {
  const was = !$('hints').hidden;
  $('hints').hidden = !open;
  $('hintsOpen').hidden = !isHost || open;
  $('hintsOpen').setAttribute('aria-expanded', String(open));
  if (was !== open) measure();
}
$('hintsOpen').addEventListener('click', () => {
  field.select(null);
  closeSheets();
  renderHints();
  if (practising) showTab('case');
  else if (!readField(field.list()).length) showTab('base');
  showHints(true);
});
$('hintsClose').addEventListener('click', () => showHints(false));

let base = null;
const TABS = { case: ['tabCase', 'caseBox'], now: ['tabNow', 'now'], base: ['tabBase', 'baseBox'] };
function showTab(name) {
  if (name === 'base') {
    if (base) base.render();
    else base = mountBase($('baseBox'), { onChange: renderHints });
  }
  for (const [key, [tab, box]] of Object.entries(TABS)) {
    $(box).hidden = key !== name;
    $(tab).setAttribute('aria-pressed', String(key === name));
  }
  $('hints').scrollTop = 0;
}
$('tabCase').addEventListener('click', () => { showTab('case'); renderHints(); });
$('tabNow').addEventListener('click', () => { showTab('now'); renderHints(); });
$('tabBase').addEventListener('click', () => showTab('base'));

function renderHints() {
  if (!isHost || !field) return;
  const hints = readField(field.list());
  $('hintsOpen').hidden = !$('hints').hidden || !!field.looking();
  $('hintsOpen').textContent = hints.length ? `Sugestões (${hints.length})` : 'Frases e soluções';
  if (practising) renderPractice();
  const own = phrases.all();
  const now = JSON.stringify([hints, own]);
  if (now === hintsShown) return;
  hintsShown = now;
  $('hintList').replaceChildren(...[...hints, fill('afirmacoes')].map((s) => {
    const card = document.createElement('article');
    const title = document.createElement('h3');
    title.textContent = s.title;
    card.className = s.law === 'Recurso' ? 'resource' : '';
    card.append(title, ...situationBody(s, own.filter((p) => p.situation === s.id)));
    return card;
  }));
}

// ---------- Praticar ----------

let exercise = null;
let allDone = false;

function startPractice() {
  const finish = (note) => {
    try { practice.save(key, note); } catch { return toast('Este aparelho não tem espaço para guardar a nota. Copie-a antes de sair.'); }
    leavePractice();
  };
  const study = practiceCase ? null : studies.get(key);
  if (lesson) {
    exercise = mountLesson($('caseBox'), lesson, {
      onStep() {
        field.select(null);
        renderPractice();
        $('hints').scrollTop = 0;
      },
      onFinish: finish,
    });
  } else exercise = !practiceCase ? mountStudy($('caseBox'), { name: study?.name, note: study?.note, onEdit: store, onFinish: leavePractice }) : mountPractice($('caseBox'), practiceCase, {
    note: practice.all()[key]?.note,
    onReveal() {
      $('tabNow').disabled = false;
      renderHints();
    },
    onFinish: finish,
  });
  // As sugestões dariam a resposta antes de o terapeuta observar.
  $('tabNow').disabled = !exercise.revealed;
  $('tabCase').textContent = lesson ? 'Lição' : practiceCase ? 'Caso' : 'Estudo';
  $('restart').hidden = !practiceCase || !!lesson;
  net = connectLocal({
    sid, onMessage, objects: practiceCase ? startObjects(practiceCase) : study?.objects ?? [],
    onStatus(ok) { online = ok; renderStatus(); renderControls(); },
  });
  showTab('case');
  showHints(true);
}

function renderPractice() {
  const { done, total, found, stepDone } = exercise.update(field.list(), { looking: !!field.looking(), above: field.isFromAbove() });
  if (lesson) {
    $('hintsOpen').textContent = exercise.label();
    if (stepDone && $('hints').hidden) toast('Feito. Continue no botão do passo, em baixo.');
    return;
  }
  $('hintsOpen').textContent = !practiceCase ? (found ? `Estudo: ${found} ${found === 1 ? 'dinâmica' : 'dinâmicas'}` : 'Ver o estudo')
    : exercise.revealed ? `Caso: ${done} de ${total} movimentos` : 'Ver o caso';
  if (exercise.revealed && total && done === total && !allDone) toast('Os movimentos propostos estão feitos. Veja o que dizem os representantes.');
  allDone = done === total;
}

// Quem vem de uma lição do curso volta à mesma lição.
const course = PRACTICE_ONLY && practising ? /^m\d+\/\d+$/.exec(new URLSearchParams(location.search).get('curso') ?? '')?.[0] : null;
if (course) {
  $('leavePractice').textContent = 'Voltar ao curso';
  $('courseBack').hidden = false;
  $('courseBack').addEventListener('click', leavePractice);
}
function leavePractice() {
  save();
  leave();
  location.href = course ? `curso.html#${course}` : PATHS.practice;
}
$('leavePractice').addEventListener('click', leavePractice);
$('restart').addEventListener('click', () => {
  closeSheets();
  field.select(null);
  net.send({ t: 'load', objects: startObjects(practiceCase) });
  toast('O campo voltou ao início do caso. Pode anular.');
});

// ---------- Barra e menu ----------

function closeSheets({ keepHints = innerWidth >= 800 } = {}) {
  if (!keepHints) { showHints(false); chat.show(false); }
  $('addSheet').hidden = true;
  $('menu').hidden = true;
  $('add').setAttribute('aria-expanded', 'false');
  $('more').setAttribute('aria-expanded', 'false');
}
function toggleSheet(sheet, opener) {
  const open = sheet.hidden;
  closeSheets();
  if (!open) return;
  if (innerWidth < 800) { showHints(false); chat.show(false); }
  field.select(null);
  stopPlacing();
  sheet.hidden = false;
  opener.setAttribute('aria-expanded', 'true');
}
$('add').addEventListener('click', () => toggleSheet($('addSheet'), $('add')));
$('addClose').addEventListener('click', closeSheets);
$('more').addEventListener('click', () => toggleSheet($('menu'), $('more')));
$('field').addEventListener('pointerdown', () => { closeSheets(); document.activeElement?.blur?.(); });
$('undo').addEventListener('click', () => net.send({ t: 'undo' }));
$('top').addEventListener('click', () => {
  const on = !field.isFromAbove();
  field.lookFrom(null);
  field.viewFromAbove(on);
  $('top').setAttribute('aria-pressed', String(on));
  if (practising) renderPractice();
});
$('talk').addEventListener('click', () => {
  const on = document.body.classList.toggle('talk');
  $('talk').setAttribute('aria-pressed', String(on));
  $('talk').querySelector('use').setAttribute('href', on ? '#i-shrink' : '#i-expand');
  $('talk').setAttribute('aria-label', on ? 'Voltar ao campo' : 'Ver o vídeo em grande');
});

$('guestMoves').addEventListener('change', (e) => net.send({ t: 'lock', guestCanMove: e.target.checked }));
$('saveImage').addEventListener('click', async () => {
  closeSheets();
  download(await field.snapshot(), `constelacao-${new Date().toISOString().slice(0, 10)}.png`);
});
$('exportFile').addEventListener('click', () => {
  closeSheets();
  save();
  exportSession(readSession(sessionId));
});
$('importFile').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = '';
  closeSheets();
  if (!file) return;
  try {
    const { objects } = await importSession(file);
    net.send({ t: 'load', objects });
    toast('Sessão importada para este campo. Pode anular para voltar atrás.');
  } catch (err) { toast(err.message); }
});
$('expel').addEventListener('click', () => { closeSheets(); $('expelDialog').showModal(); });
$('expelYes').addEventListener('click', () => net.send({ t: 'expel', pid: guestPid }));
$('toPanel').addEventListener('click', () => {
  save();
  leave();
  location.href = PATHS.panel;
});
$('waitLeave').addEventListener('click', () => {
  leave();
  showNotice('Saiu da sala de espera', 'Pode voltar a pedir para entrar com a mesma ligação.');
});
$('clear').addEventListener('click', () => {
  closeSheets();
  net.send({ t: 'clear' });
  toast('Campo limpo. Pode anular para o recuperar.');
});
$('invite').addEventListener('click', openInvite);
$('leave').addEventListener('click', () => { closeSheets(); $(isHost ? 'endDialog' : 'leaveDialog').showModal(); });
$('endYes').addEventListener('click', () => { if (!net.send({ t: 'end' })) toast('Sem ligação ao servidor. Tente de novo dentro de momentos.'); });
$('leaveYes').addEventListener('click', () => {
  leave();
  showNotice('Saiu da sessão', 'Pode voltar a entrar com a mesma ligação enquanto a sessão estiver aberta.');
});

function openInvite() {
  invited = true;
  closeSheets();
  $('link').value = guestLink;
  $('share').hidden = !navigator.share;
  $('inviteNote').textContent = '';
  if (!$('inviteDialog').open) $('inviteDialog').showModal();
}
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(guestLink); } catch { $('link').select(); document.execCommand('copy'); }
  $('inviteNote').textContent = 'Ligação copiada. Envie-a só ao seu cliente.';
});
$('share').addEventListener('click', () => navigator.share({ title: 'Convite para a sessão', url: guestLink }).catch(() => {}));

function renderControls() {
  if (!field) return;
  const list = field.list();
  $('empty').hidden = list.length > 0 || !!placing;
  $('emptyText').textContent = canMove()
    ? 'O campo está vazio. Comece por colocar quem representa o cliente.'
    : 'O campo está vazio. O terapeuta vai colocar os representantes.';
  $('add').disabled = !canMove();
  $('undo').disabled = !canMove() || !canUndo;
  $('guestMoves').checked = guestCanMove;
  $('clear').disabled = !list.length;
  $('expel').disabled = !guestPid;
}

function renderStatus() { $('offline').hidden = online; }

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500);
}

document.addEventListener('keydown', (e) => {
  if (!field || $('session').hidden || document.querySelector('dialog[open]')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (e.key === 'Escape') {
    if (field.looking()) field.lookFrom(null);
    else if (placing) stopPlacing();
    else { closeSheets(); field.select(null); }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return void (canMove() && net.send({ t: 'undo' })); }
  const o = field.get(field.selected());
  if (!o || !canMove() || e.ctrlKey || e.metaKey) return;
  const step = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
  if (step) {
    e.preventDefault();
    const x = o.x + step[0];
    const z = o.z + step[1];
    if (Math.hypot(x, z) <= 4) edit({ x, z });
  } else if (e.key === 'q' || e.key === 'Q') turn(-15);
  else if (e.key === 'e' || e.key === 'E') turn(15);
  else if (e.key === 'Delete' || e.key === 'Backspace') removeSelected();
});

// Usado pelos testes de ponta a ponta.
window.__sessao = { get field() { return field; }, call };
