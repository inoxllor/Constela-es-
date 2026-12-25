import { createField } from './field.js';
import { connect } from './net.js';
import { createCall } from './call.js';
import { createMedia } from './media.js';
import { COLORS, COLOR_NAMES, KINDS, PRESETS } from './shared.js';

const $ = (id) => document.getElementById(id);
const [sessionId, roleCode, key] = location.hash.slice(1).split('.');
const role = { t: 'host', c: 'guest' }[roleCode];
const isHost = role === 'host';
const peerWord = isHost ? 'cliente' : 'terapeuta';
const storageKey = `constelacao:${sessionId}`;
const sid = Math.random().toString(36).slice(2, 12);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

let net = null;
let field = null;
let online = false;
let guestCanMove = true;
let canUndo = false;
let peer = null;
let guestLink = '';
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
  $('notice').hidden = false;
  $('noticeTitle').textContent = title;
  $('noticeText').textContent = text;
}

if (!sessionId || !role || !key) {
  showNotice('Esta ligação está incompleta', 'Abra a ligação do convite tal como a recebeu, ou peça outra ao seu terapeuta.');
} else {
  $('lobbyTitle').textContent = isHost ? 'A sua sessão está pronta' : 'A sua sessão vai começar';
  $('lobbyText').textContent = isHost
    ? 'Confirme a câmara e o microfone. O convite para o cliente aparece logo que entrar.'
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
    const measure = () => {
      const wide = innerWidth >= 800;
      field.setInsets({ top: wide ? 40 : $('videos').offsetHeight + 24, bottom: document.querySelector('.dock').offsetHeight + 24 });
    };
    measure();
    addEventListener('resize', measure);
  } catch (err) {
    console.error(err);
    return showNotice('Este navegador não consegue mostrar o campo', 'Experimente com o Chrome, o Safari ou o Firefox atualizados.');
  }
  net = connect({
    hello: () => ({ id: sessionId, role, key, sid, name: myName, mic: media.has('audio'), cam: media.has('video') }),
    onMessage,
    onStatus(ok) {
      online = ok;
      renderStatus();
      renderControls();
    },
    onClosed(reason) {
      leave();
      const texts = {
        ended: ['A sessão terminou', 'O campo foi apagado do servidor. Reserve um momento para si antes de voltar ao dia.'],
        replaced: ['A sessão continua noutro separador', 'Esta ligação foi aberta noutro separador ou aparelho. Pode fechar esta página.'],
        expired: ['Este convite já expirou', 'Os convites duram 30 dias. É preciso abrir uma sessão nova.'],
        invalid: ['Este convite não é válido', 'Confirme se copiou a ligação completa ou peça outra ao seu terapeuta.'],
      };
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
  $('peerText').textContent = !peer
    ? `À espera do ${peerWord}`
    : callFailures >= 2 && !live
      ? 'O vídeo não passa nesta rede. Experimente outra rede Wi-Fi ou dados móveis.'
      : !live ? 'A ligar o vídeo…' : 'Câmara desligada';
}

// ---------- Mensagens ----------

let counter = 0;
const lastSent = new Map();

function onMessage(m) {
  switch (m.t) {
    case 'welcome': {
      call.setIce(m.ice);
      if (m.guestPath) guestLink = location.origin + m.guestPath;
      const saved = isHost && m.fresh ? readSaved() : null;
      applyState(m);
      if (saved) net.send({ t: 'restore', ...saved });
      setPeer(m.peer);
      net.send({ t: 'media', mic: media.has('audio'), cam: media.has('video') });
      if (isHost && !m.peer && !saved && !m.objects.length) openInvite();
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
    case 'sig': call.receive(m.d); break;
    case 'ended': forget(); break;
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

// O terapeuta guarda o campo neste aparelho até terminar a sessão, para o repor
// se o servidor reiniciar a meio.
let saveTimer;
function readSaved() {
  try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; }
}
function forget() {
  clearTimeout(saveTimer);
  try { localStorage.removeItem(storageKey); } catch { /* sem armazenamento */ }
}
function changed() {
  renderControls();
  if (!isHost) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ objects: field.list(), guestCanMove })); } catch { /* cheio */ }
  }, 400);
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
const turn = (deg) => edit({ a: field.get(field.selected()).a + (deg * Math.PI) / 180 });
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

function renderPanel() {
  if (!field) return;
  const obj = field.get(field.selected());
  // Durante um arrasto o painel fica escondido, para o campo estar à vista.
  $('panel').hidden = !obj || !!field.looking() || !!field.dragging();
  field.setLift($('panel').hidden || innerWidth >= 800 ? 0 : ($('panel').offsetHeight + 8) / 2);
  if (!obj) return;
  closeSheets();
  if (document.activeElement !== $('label')) $('label').value = obj.label;
  $('label').placeholder = KINDS[obj.kind].name;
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
  if (id) {
    const o = field.get(id);
    $('lookText').textContent = `Está a ver a partir de ${o.label || KINDS[o.kind].name}. Arraste para olhar à volta.`;
  }
  renderPanel();
}

// ---------- Barra e menu ----------

function closeSheets() {
  $('addSheet').hidden = true;
  $('menu').hidden = true;
  $('add').setAttribute('aria-expanded', 'false');
  $('more').setAttribute('aria-expanded', 'false');
}
function toggleSheet(sheet, opener) {
  const open = sheet.hidden;
  closeSheets();
  if (!open) return;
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
  const blob = await field.snapshot();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `constelacao-${new Date().toISOString().slice(0, 10)}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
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
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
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
