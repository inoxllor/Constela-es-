import { createField } from './field.js';
import { connect } from './net.js';
import { connectLocal } from './local.js';
import { caseById, startObjects } from './casos.js';
import { lessonById } from './licoes.js';
import { named, voice, withName } from './pratica.js';
import { mountLesson, mountPractice, mountStudy } from './pratica-ui.js';
import { appName, cleanCallUrl } from './chamada-externa.js';
import { createChat } from './chat.js';
import { createCall } from './call.js';
import { createMedia } from './media.js';
import { announce, chime, listen } from './som.js';
import { changes, comparePng } from './comparar.js';
import { map } from './mapa.js';
import { download, exportSession, exportStudy, importSession, lastName, phrases, practice, quietMode, readSession, saveSession, studies, token } from './store.js';
import { fill } from './base.js';
import { mountBase, situationBody } from './base-ui.js';
import { compass, readField, roleOf } from './leitura.js';
import { PATHS, PRACTICE_ONLY } from './site.js';
import { CONSENT, CLIENT_COLOR, COLORS, COLOR_NAMES, KINDS, PRESETS } from './shared.js';

const $ = (id) => document.getElementById(id);
const [sessionId, roleCode, key] = location.hash.slice(1).split('.');
// Praticar: o terapeuta sozinho com o campo. Não há servidor, chamada nem sessão guardada.
const practising = sessionId === 'pratica' && roleCode === 'p';
const lesson = practising ? lessonById(key) : null;
const practiceCase = practising ? lesson ?? caseById(key) : null;
// Num caso, o cliente aparece com o nome próprio. Uma lição não tem cliente com nome.
const namedCase = lesson ? null : practiceCase;
const withNames = (list) => withName(namedCase, list);
const labelOf = (o) => withNames([o])[0].label;
const role = practising ? 'host' : { t: 'host', c: 'guest', g: 'group' }[roleCode];
const isHost = role === 'host';
const inGroup = role === 'group';
const peerWord = isHost ? 'cliente' : 'terapeuta';
const sid = Math.random().toString(36).slice(2, 12);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

// Permite ao cliente recarregar a página sem voltar a pedir autorização.
const passKey = `entrada:${inGroup ? 'grupo:' : ''}${sessionId}`;
function readPass() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(passKey));
    if (saved?.pass) return saved;
  } catch { /* começa de novo */ }
  return { pass: newId() + newId(), ticket: '' };
}
const entry = isHost ? {} : readPass();
const keepEntry = () => { try { sessionStorage.setItem(passKey, JSON.stringify(entry)); } catch { /* sem armazenamento */ } };

let net = null;
let field = null;
let online = false;
let guestCanMove = true;
let canUndo = false;
let peer = null;
let guestLink = '';
let groupLink = '';
let guestPid = null;
let invited = false;
let myName = '';
let wakeLock = null;

/** Campo escondido: quem o pediu, ou null. */
let veil = null;
let wantsStop = false;
let me = null;
/** Todos os que estão na sessão além do terapeuta. */
let group = [];
const myPlace = () => group.find((p) => p.pid === me)?.stands ?? null;
const observing = () => inGroup && group.find((p) => p.pid === me)?.part !== 'rep';

/** Um representante do grupo só mexe na figura cujo lugar ocupa. */
const canMove = (id) => online && (isHost || (!veil && (inGroup ? !!id && id === myPlace() : guestCanMove)));

// ---------- Entrada ----------

// Outro convite aberto neste separador só muda o fim do endereço: a página tem de recomeçar.
addEventListener('hashchange', () => location.reload());

const media = createMedia((kind, track) => {
  call?.setTrack(kind, track);
  for (const c of extras.values()) c.call.setTrack(kind, track);
  for (const el of [$('lobbyVideo'), $('selfVideo')]) el.srcObject = media.preview;
  showMedia();
  if (online) net.send({ t: 'media', ...mediaState() });
  if (kind === 'audio') renderMeter();
});
const mediaState = () => ({ mic: media.has('audio'), cam: media.has('video'), blocked: !media.has('audio') && media.refused('audio') });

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

// Antes de entrar: a barra mexe com a voz, para a pessoa saber que o microfone funciona.
let stopMeter = null;
let heard = false;
function renderMeter() {
  stopMeter?.();
  stopMeter = null;
  const on = media.has('audio') && !$('lobby').hidden;
  $('soundTest').hidden = !on;
  if (media.has('audio')) $('silent').hidden = true;
  $('enter').hidden = !$('silent').hidden;
  if (!on) return;
  heard = false;
  $('meterText').textContent = 'Diga alguma coisa: a barra deve mexer.';
  stopMeter = listen(media.track('audio'), (level) => {
    $('meterBar').style.width = `${Math.round(level * 100)}%`;
    if (heard || level < 0.12) return;
    heard = true;
    $('meterText').textContent = 'O microfone está a funcionar.';
  });
}

async function toggleMedia(kind) {
  if (media.has(kind)) return media.turnOff(kind);
  if (await media.turnOn(kind)) return;
  const what = kind === 'audio' ? 'o microfone' : 'a câmara';
  const text = `Não foi possível usar ${what}. Autorize o acesso nas definições do navegador, junto ao endereço da página.`;
  if ($('lobby').hidden) toast(text);
  else $('lobbyNote').textContent = text;
  // O terapeuta fica a saber porque é que a pessoa não se ouve.
  if (online) net.send({ t: 'media', ...mediaState() });
}

for (const b of document.querySelectorAll('[data-media]')) b.addEventListener('click', () => toggleMedia(b.dataset.media));

$('turnOn').addEventListener('click', async () => {
  $('lobbyNote').textContent = '';
  for (const kind of ['audio', 'video']) if (!media.has(kind)) await toggleMedia(kind);
});
$('testSound').addEventListener('click', () => {
  chime();
  $('lobbyNote').textContent = 'Se não ouviu dois toques, aumente o volume do aparelho ou veja se os auscultadores estão ligados.';
});

async function copyText(text, note, field) {
  try { await navigator.clipboard.writeText(text); } catch { field.select(); document.execCommand('copy'); }
  note.textContent = 'Código copiado.';
}

/** O código que fica no ecrã depois de a sessão terminar. */
let lastCode = '';
let ended = false;
function showNotice(title, text) {
  // Uma caixa aberta dentro da sessão deixaria a página presa.
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  $('lobby').hidden = true;
  $('session').hidden = true;
  $('waitRoom').hidden = true;
  $('notice').hidden = false;
  if (isHost) Object.assign($('noticeLink'), { href: PATHS.panel, textContent: PRACTICE_ONLY ? 'Voltar à prática' : 'Ir para o painel' });
  $('noticeTitle').textContent = title;
  $('noticeText').textContent = text;
  $('noticeCode').hidden = !ended || !lastCode;
  $('noticeCodeValue').value = lastCode;
}
$('noticeCodeCopy').addEventListener('click', () => copyText(lastCode, $('noticeCodeNote'), $('noticeCodeValue')));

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
  $('lobbyTitle').textContent = isHost ? 'A sua sessão está pronta' : inGroup ? 'Entrar no grupo' : 'A sua sessão vai começar';
  $('lobbyText').textContent = isHost
    ? 'Confirme a câmara e o microfone. Quando o cliente abrir o convite, é avisado e decide se o deixa entrar.'
    : inGroup ? 'Foi convidado para representar ou para observar. O terapeuta decide ao deixá-lo entrar. O que vir e ouvir aqui é confidencial: não grave e não comente fora.'
    : 'Confirme a câmara e o microfone antes de entrar. Procure um lugar sossegado, sem interrupções.';
  $('nameHelp').textContent = inGroup ? 'É o nome que todos os presentes vão ver.' : `É o nome que o ${peerWord} vai ver.`;
  document.body.dataset.role = role;
  $('name').value = lastName.get(role);
  $('resumeBox').hidden = role !== 'guest';
  // Quem recarrega a página já o deu neste separador.
  const asks = !isHost && entry.consent !== CONSENT;
  for (const id of ['consentBox', 'consentHelp']) $(id).hidden = !asks;
  $('consent').required = asks;
  $('lobby').hidden = false;
  showMedia();
}

$('lobbyForm').addEventListener('submit', (e) => {
  e.preventDefault();
  // Um observador do grupo não precisa de som, e aqui ainda não se sabe quem o é.
  // Com a chamada noutra app, o microfone desta página fica mesmo desligado.
  const elsewhere = isHost ? readSession(sessionId)?.outside : entry.elsewhere;
  if (!inGroup && !elsewhere && !media.has('audio') && $('silent').hidden) {
    $('silent').hidden = false;
    $('enter').hidden = true;
    return $('silentOn').focus();
  }
  goIn();
});
$('silentGo').addEventListener('click', goIn);
$('silentOn').addEventListener('click', () => toggleMedia('audio'));
function goIn() {
  if (!$('lobbyForm').reportValidity()) return;
  if (!isHost) {
    entry.consent = CONSENT;
    keepEntry();
  }
  lastName.set(role, $('name').value.trim());
  myName = $('name').value.trim() || (isHost ? 'Terapeuta' : inGroup ? 'Participante' : 'Cliente');
  enter();
}

async function enter() {
  await document.fonts.load('500 44px "Alegreya Sans"').catch(() => {});
  $('lobby').hidden = true;
  renderMeter();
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
      labelOf,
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
    hello: () => ({ id: sessionId, role, key, sid, name: myName, ...entry, ...mediaState() }),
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
        cancelled: ['Esta sessão foi cancelada', 'Se quiser marcar outra, escolha uma hora na página de marcação.'],
        moved: ['Esta sessão vai mudar de hora', 'O terapeuta ainda não confirmou a hora nova. Quando confirmar, recebe um email, e esta ligação volta a funcionar.'],
        refused: ['O terapeuta não autorizou a entrada', 'Se achar que foi engano, fale com o seu terapeuta e abra o convite outra vez.'],
        expelled: ['Já não está nesta sessão', 'O terapeuta terminou a sua participação. Se precisar de voltar, fale primeiro com ele.'],
        consent: ['Falta o seu consentimento', 'Abra o convite outra vez e leia o texto antes de entrar.'],
        full: ['Há demasiados pedidos de entrada', 'Espere um pouco e abra o convite outra vez.'],
        replaced: ['A sessão continua noutro separador', 'Esta ligação foi aberta noutro separador ou aparelho. Pode fechar esta página.'],
        expired: ['Este convite já expirou', 'Os convites duram 30 dias. É preciso abrir uma sessão nova.'],
        invalid: ['Este convite não é válido', 'Confirme se copiou a ligação completa ou peça outra ao seu terapeuta.'],
      };
      if (['expelled', 'refused', 'consent'].includes(reason)) sessionStorage.removeItem(passKey);
      ended = reason === 'ended';
      if (isHost) announce([]);
      showNotice(...(texts[reason] ?? texts.invalid));
    },
  });
  keepAwake();
}

function leave() {
  net?.stop();
  call.stop();
  for (const sid of [...extras.keys()]) dropExtra(sid);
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
  send: (d) => peer && net?.send({ t: 'sig', to: peer.sid, d }),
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
  $('peerMuted').textContent = isHost && peer?.blocked ? 'microfone bloqueado' : 'sem som';
  const elsewhere = outside && !(live && peer.cam);
  $('outsideOpen').hidden = !elsewhere;
  document.body.classList.toggle('call-elsewhere', !!elsewhere);
  $('peerText').textContent = elsewhere
    ? appName(outside)
    : !peer
    ? `À espera do ${peerWord}`
    : callFailures >= 2 && !live
      ? `O vídeo não passa nesta rede. ${isHost ? 'Use o chat ou outra app, no menu Mais.' : 'Use o chat para falar com o terapeuta.'}`
      : !live && peer.cam ? 'A ligar o vídeo…' : 'Câmara desligada';
}

// ---------- Grupo: representantes e observadores ----------

/** Uma chamada e um mosaico por cada pessoa além das duas principais. */
const extras = new Map();
let iceServers = [];

function dropExtra(sid) {
  const x = extras.get(sid);
  if (!x) return;
  extras.delete(sid);
  x.call.stop();
  x.tile.remove();
}

/** Entre duas pessoas, só uma propõe a chamada: o terapeuta, depois o cliente, depois a ordem dos números. */
const isClient = (p) => p.part === 'guest' || p.part === 'pair';
const proposes = (p) => isHost || (role === 'guest' ? p.part !== 'guest' : !isClient(p) && sid < p.sid);

function addExtra(p) {
  const tile = document.createElement('div');
  const video = document.createElement('video');
  const text = document.createElement('p');
  tile.className = 'tile';
  Object.assign(video, { autoplay: true, playsInline: true });
  text.className = 'tile-name';
  tile.append(video, text);
  $('groupTiles').append(tile);
  const c = createCall({
    isHost: proposes(p),
    send: (d) => net?.send({ t: 'sig', to: p.sid, d }),
    onRemote(stream) {
      video.srcObject = stream;
      if (stream) video.play().catch(() => {});
    },
    onState(state) { extras.get(p.sid).live = state === 'connected'; renderTiles(); },
  });
  extras.set(p.sid, { call: c, tile, video, text, live: false });
  c.setIce(iceServers);
  c.setGroup(true);
  for (const kind of ['audio', 'video']) c.setTrack(kind, media.track(kind));
  c.setPeer(p);
}

const placeName = (id) => { const o = field.get(id); return o ? o.label || KINDS[o.kind].name : ''; };

function renderTiles() {
  for (const p of group) {
    const x = extras.get(p.sid);
    if (!x) continue;
    const does = p.part === 'guest' ? 'cliente' : p.part === 'pair' ? 'com o cliente' : p.part === 'obs' ? 'observa' : p.stands ? placeName(p.stands) : 'representa';
    x.tile.classList.toggle('on', x.live && p.cam);
    x.text.textContent = `${p.name}${p.name.toLowerCase() === does ? '' : ` (${does})`}${p.part !== 'obs' && !p.mic ? ', sem som' : ''}`;
  }
  if ($('groupTiles').hidden === extras.size > 0) {
    $('groupTiles').hidden = !extras.size;
    measure();
  }
}

function setGroup(list) {
  const known = new Map(group.map((p) => [p.pid, p]));
  const mine = known.get(me);
  group = list;
  const now = list.find((p) => p.pid === me);
  // O interlocutor principal já tem o seu mosaico.
  const rest = list.filter((p) => p.pid !== me && p.sid !== peer?.sid && !(isHost && p.part === 'guest'));
  for (const s of [...extras.keys()]) if (!rest.some((p) => p.sid === s)) dropExtra(s);
  for (const p of rest) if (!extras.has(p.sid)) addExtra(p);
  call.setGroup(rest.length > 0);
  if (!isHost || known.size) {
    for (const p of rest) if (p.part !== 'guest' && !known.has(p.pid) && me !== null) toast(`${p.name} entrou ${p.part === 'pair' ? 'na sessão' : 'no grupo'}.`);
  }
  if (now && inGroup) {
    document.body.dataset.part = now.part;
    if (now.part === 'obs') { media.turnOff('audio'); media.turnOff('video'); }
    if (now.stands !== (mine?.stands ?? null)) {
      toast(now.stands ? `Está no lugar de ${placeName(now.stands)}. Pode mover e rodar só esta figura.` : `Saiu do lugar. Volta a ser ${now.name}.`);
      field.select(now.stands);
    } else if (!mine) toast(now.part === 'rep' ? 'Entrou como representante. O terapeuta vai dizer-lhe que lugar ocupa.' : 'Entrou como observador. Vê e ouve, sem som nem imagem sua.');
  }
  renderTiles();
  renderGroupDialog();
  renderPanel();
  renderControls();
}

function renderGroupDialog() {
  if (!isHost) return;
  const people = group.filter((p) => p.part !== 'guest');
  const make = (tag, props, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
  $('groupList').replaceChildren(...people.map((p) => {
    const part = p.part === 'pair' ? make('span', { textContent: 'com o cliente' }) : make('select', { onchange: (e) => net.send({ t: 'part', pid: p.pid, part: e.target.value }) }, new Option('Representa', 'rep'), new Option('Observa', 'obs'));
    if (p.part !== 'pair') {
      part.value = p.part;
      part.setAttribute('aria-label', `Papel de ${p.name}`);
    }
    const out = make('button', { type: 'button', className: 'plain danger', textContent: 'Retirar', onclick: () => net.send({ t: 'expel', pid: p.pid }) });
    out.setAttribute('aria-label', `Retirar ${p.name}`);
    return make('li', {}, make('span', {}, make('strong', { textContent: p.name }), p.stands ? ` no lugar de ${placeName(p.stands)}` : ''), part, out);
  }));
}
$('participants').addEventListener('click', () => {
  closeSheets();
  $('groupLink').value = groupLink;
  $('groupNote').textContent = '';
  renderGroupDialog();
  $('groupDialog').showModal();
});
$('groupCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(groupLink); } catch { $('groupLink').select(); document.execCommand('copy'); }
  $('groupNote').textContent = 'Ligação copiada. Não a envie ao cliente: o convite dele é outro.';
});
$('stand').addEventListener('change', (e) => {
  const id = field.selected();
  const pid = e.target.value || group.find((p) => p.stands === id)?.pid;
  if (pid) net.send({ t: 'part', pid, stands: e.target.value ? id : null });
});

function renderStand(obj) {
  const reps = group.filter((p) => p.part === 'rep');
  $('standRow').hidden = !isHost || !reps.length;
  if (document.activeElement === $('stand')) return;
  $('stand').replaceChildren(new Option('Ninguém', ''), ...reps.map((p) => new Option(p.name, p.pid)));
  $('stand').value = reps.find((p) => p.stands === obj.id)?.pid ?? '';
}

// ---------- Parar e esconder o campo ----------

function setVeil(next) {
  const was = veil;
  veil = next;
  if (!next) wantsStop = false;
  const byClient = next?.by === 'guest';
  $('veil').hidden = isHost || !next;
  $('veilBar').hidden = !isHost || !next;
  $('hide').textContent = next ? 'Voltar a mostrar o campo' : 'Esconder o campo';
  $('veilTitle').textContent = byClient ? 'Estamos parados' : 'O campo está escondido';
  $('veilText').textContent = !byClient ? 'O terapeuta tapou o campo por um momento.'
    : wantsStop ? 'Fez bem em dizer. O campo ficou tapado e nada se move.' : `${next.name} pediu para parar. O campo ficou tapado e nada se move.`;
  // Só quem pediu para parar diz que já pode continuar.
  $('ready').hidden = !byClient || next.pid !== me;
  $('ready').setAttribute('aria-pressed', String(!!next?.ready));
  $('ready').textContent = next?.ready ? 'Afinal, ainda não' : 'Podemos continuar';
  if (byClient && next.ready && next.pid === me) $('veilText').textContent = 'O terapeuta já sabe que pode continuar. O campo volta quando ele o mostrar.';
  $('veilBarText').textContent = byClient && next.ready ? `${next.name} diz que podem continuar. Mostre o campo quando fizer sentido.`
    : byClient ? `${next.name} pediu para parar. Fique com a pessoa. Só você vê o campo.` : 'Só você vê o campo.';
  if (isHost && next?.ready && !was?.ready) toast(`${next.name} diz que podem continuar.`);
  $('veilBar').classList.toggle('asked', byClient);
  if (isHost && !practising) store({ veil: next });
  if (!!was !== !!next) {
    if (next && !isHost) { field.lookFrom(null); field.select(null); stopPlacing(); closeSheets(); $('veilTitle').focus(); }
    if (!next && !isHost) toast('O campo voltou a estar à vista.');
    renderPanel();
  }
  renderControls();
}
$('stop').addEventListener('click', () => {
  // Tapa já neste aparelho, mesmo que a ligação falhe.
  wantsStop = true;
  setVeil({ by: 'guest', name: myName });
  if (!net.send({ t: 'stop' })) toast('Sem ligação ao servidor. Diga ao terapeuta de viva voz, ou pelo telefone.');
});
$('ready').addEventListener('click', () => {
  if (!net.send({ t: 'ready', on: !veil?.ready })) toast('Sem ligação ao servidor. Diga ao terapeuta de viva voz.');
});
$('hide').addEventListener('click', () => { closeSheets(); net.send({ t: 'veil', on: !veil }); });
$('veilOff').addEventListener('click', () => net.send({ t: 'veil', on: false }));

// ---------- Quando o som ou o vídeo falham ----------

const chat = createChat({
  role, me: () => me,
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
  else { entry.elsewhere = !!outside; keepEntry(); }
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
/** Figuras movidas ou postas aqui que o servidor ainda não devolveu. */
const unconfirmed = new Set();

function onMessage(m) {
  switch (m.t) {
    case 'waiting':
      $('waitRoom').hidden = false;
      $('waitText').textContent = m.ready
        ? 'O terapeuta já foi avisado e vai deixar entrar assim que puder. Mantenha esta página aberta.'
        : 'O terapeuta ainda não chegou. É avisado assim que abrir o site. Mantenha esta página aberta.';
      $('session').hidden = true;
      $('offline').hidden = true;
      break;
    case 'welcome': {
      $('waitRoom').hidden = true;
      $('session').hidden = false;
      iceServers = m.ice;
      me = m.me;
      call.setIce(m.ice);
      if (m.ticket) {
        entry.ticket = m.ticket;
        keepEntry();
      }
      if (m.guestPath) {
        guestLink = location.origin + m.guestPath;
        groupLink = location.origin + m.groupPath;
        store({ hostKey: key, guestKey: m.guestPath.split('.').at(-1), groupKey: m.groupPath.split('.').at(-1), ended: false });
      }
      const saved = isHost && m.fresh && !practising ? readSession(sessionId) : null;
      applyState(saved ? { ...m, objects: saved.objects, guestCanMove: saved.guestCanMove !== false } : m);
      if (saved) net.send({ t: 'restore', objects: saved.objects, guestCanMove: saved.guestCanMove, expelled: saved.expelled, outside: saved.outside, parts: saved.parts, veil: saved.veil, startedAt: saved.startedAt, minutes: saved.minutes });
      else {
        setOutside(m.outside);
        // O pedido para parar pode ter-se perdido com a ligação.
        if (wantsStop && !m.veil) net.send({ t: 'stop' });
        else setVeil(m.veil ?? null);
      }
      chat.history(m.chat);
      setPeer(m.peer);
      setGroup(m.group ?? []);
      net.send({ t: 'media', ...mediaState() });
      if (unconfirmed.size) toast('A ligação voltou. O que moveu sem rede não chegou ao outro lado: confirme o campo.');
      unconfirmed.clear();
      if (role === 'guest' && $('resumeCode').value.trim()) {
        net.send({ t: 'resume', code: $('resumeCode').value });
        $('resumeCode').value = '';
      }
      if (isHost && !m.peer && !invited && !practising) openInvite();
      break;
    }
    case 'state': applyState(m); break;
    case 'add': if (m.by === sid) unconfirmed.delete(m.obj.id); field.upsert(m.obj); canUndo = true; changed(); break;
    case 'del': field.remove(m.id); canUndo = true; changed(); break;
    case 'upd': {
      canUndo = true;
      const obj = field.get(m.id);
      const old = m.by === sid && m.n !== lastSent.get(m.id);
      if (m.by === sid && !old) unconfirmed.delete(m.id);
      if (obj && !old && field.dragging() !== m.id) {
        field.upsert({ ...obj, ...m.p });
        if (m.by !== sid && field.selected() === m.id) renderPanel();
      }
      changed();
      break;
    }
    case 'sel': field.setPeerSelection(m.id); break;
    case 'peer': setPeer(m.peer); break;
    case 'media': if (peer) Object.assign(peer, { mic: m.mic, cam: m.cam, blocked: m.blocked }); renderPeer(); break;
    case 'chat': chat.add(m.msg, true); break;
    case 'outside': setOutside(m.url); break;
    case 'group': setGroup(m.list); break;
    case 'veil': setVeil(m.veil); break;
    case 'sig':
      if (m.from === peer?.sid) call.receive(m.d);
      else extras.get(m.from)?.call.receive(m.d);
      break;
    case 'people': renderPeople(m); break;
    case 'clock':
      clock = m;
      if (!practising) store({ startedAt: m.startedAt, minutes: m.minutes });
      renderClock();
      break;
    case 'code': showCode(m.code); break;
    case 'resumed':
      toast(!m.ok ? practising ? 'Este código não está completo ou não é da prática. Os das sessões com clientes só abrem no site das sessões.' : 'Este código não está completo ou não é deste site.'
        : m.asked ? 'O campo já tem figuras. O terapeuta vai decidir se monta o do código.'
        : `O campo voltou a ficar como em ${dayText(m.at)}.`);
      break;
    case 'resumeAsk':
      askedCode = m.code;
      $('askCodeText').textContent = `${m.name} trouxe um código de ${dayText(m.at)}. O campo atual sai, mas pode recuperá-lo em Anular.`;
      if (!$('askCodeDialog').open) $('askCodeDialog').showModal();
      break;
    case 'ended': lastCode = m.code ?? ''; if (isHost) { save(); store({ ended: true }); } break;
  }
}

function applyState(m) {
  const before = guestCanMove;
  guestCanMove = m.guestCanMove;
  canUndo = m.canUndo;
  field.setObjects(m.objects);
  if (role === 'guest' && before !== guestCanMove) {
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
    if (!practiceCase && (studies.get(key) || patch.objects?.length || patch.name || patch.note || patch.comment)) {
      const { objects, name, note, comment, first } = patch;
      studies.save(key, Object.fromEntries(Object.entries({ objects, name, note, comment, first }).filter(([, v]) => v !== undefined)));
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

function renderPeople({ waiting, guest, expelled, parts }) {
  store({ expelled, parts });
  announce(waiting);
  guestPid = guest?.pid ?? null;
  if (waiting.length && $('inviteDialog').open) $('inviteDialog').close();
  $('knock').hidden = !waiting.length;
  $('knock').replaceChildren(...waiting.map((p) => {
    const row = document.createElement('div');
    const text = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = p.name;
    text.append(name, p.group ? ' quer entrar no grupo' : guest ? ` também quer entrar. Autorize só se vier com ${guest.name}.` : ' quer entrar');
    const make = (label, className, t, part) => {
      const b = document.createElement('button');
      Object.assign(b, { type: 'button', textContent: label, className, onclick: () => net.send({ t, pid: p.pid, part }) });
      return b;
    };
    if (p.group) {
      row.append(text, make('Recusar', 'plain', 'refuse'), make('Só observa', 'plain', 'admit', 'obs'), make('Representa', 'primary', 'admit', 'rep'));
      return row;
    }
    const yes = guest ? make('Entram juntos', 'primary', 'admit', 'pair') : make('Autorizar', 'primary', 'admit');
    row.append(text, make('Recusar', 'plain', 'refuse'), yes);
    return row;
  }));
  renderControls();
}
function changed() {
  renderControls();
  if (extras.size) renderTiles();
  movedAt = Date.now();
  if (quietMode.get() && practising) {
    clearTimeout(quietTimer);
    quietTimer = setTimeout(() => { renderPractice(); renderPanel(); }, QUIET_MS + 50);
  }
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
    if (!practising) unconfirmed.add(id);
    net.send({ t: 'upd', id, p, n: counter });
  }
  queued.clear();
}

function edit(patch, last = true) {
  const id = field.selected();
  const obj = field.get(id);
  if (!obj || !canMove(id)) return;
  field.upsert({ ...obj, ...patch });
  sendPatch(id, patch, last);
}

let placing = null;
function startPlacing(label, kind, color) {
  placing = { label, kind, color: color ?? (KINDS[kind].person && roleOf({ label }) === 'cliente' ? CLIENT_COLOR : KINDS[kind].color) };
  field.setPlacing(placing);
  closeSheets();
  $('placeText').textContent = `Toque no campo para colocar ${label || KINDS[kind].name}. Arraste para escolher a direção.`;
  $('placeBar').hidden = false;
  renderControls();
  $('placeCentre').focus({ preventScroll: true });
}
function stopPlacing() {
  placing = null;
  field.setPlacing(null);
  $('placeBar').hidden = true;
  renderControls();
}
function place(at) {
  const obj = { id: newId(), pose: 'pe', field: 0.5, ...placing, ...at };
  stopPlacing();
  if (!net.send({ t: 'add', obj })) return;
  if (!practising) unconfirmed.add(obj.id);
  field.upsert(obj);
  field.select(obj.id);
}
/** Põe no centro, ou no lugar livre mais próximo dele. Para quem usa o teclado. */
function placeAtCentre() {
  const list = field.list();
  for (let i = 0; i < 60; i++) {
    const r = 0.5 * Math.sqrt(i);
    const spot = { x: r * Math.cos(i * 2.4), z: r * Math.sin(i * 2.4) };
    if (i < 59 && list.some((o) => Math.hypot(o.x - spot.x, o.z - spot.z) < 0.9)) continue;
    place({ ...spot, a: 0 });
    return $('field').focus();
  }
}
$('placeCentre').addEventListener('click', placeAtCentre);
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
  bandeira: '<path d="M6 3h2v18H6zM9 4h10l-3 3.5 3 3.5H9z"/>',
  muro: '<path d="M3 6h8v4H3zM13 6h8v4h-8zM3 16h8v4H3zM13 16h8v4h-8zM7 11h10v4H7z"/>',
  porta: '<path d="M6 3h12v18H6z"/>',
};
const icon = (kind, color = KINDS[kind].color) => {
  const span = document.createElement('span');
  span.className = 'fig';
  span.style.color = color;
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[kind]}</svg>`;
  return span;
};
const button = (text, kind, color) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(icon(kind, color), text);
  return b;
};

for (const group of PRESETS) {
  const h = document.createElement('h3');
  h.textContent = group.title;
  const box = document.createElement('div');
  box.className = 'choices';
  for (const [label, kind, text = label, color = undefined] of group.items) {
    const b = button(text, kind, color ?? (label === 'Cliente' ? CLIENT_COLOR : undefined));
    b.addEventListener('click', () => startPlacing(label, kind, color));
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
  if (!id || inGroup || !canMove(id)) return;
  net.send({ t: 'del', id });
  field.remove(id);
}

/** O campo ajusta-se ao espaço entre os vídeos e a barra, ou as sugestões no telemóvel. */
function measure() {
  const wide = innerWidth >= 800;
  field?.setInsets({
    top: wide ? 40 : $('videos').offsetHeight + 24 + ($('groupTiles').hidden ? 0 : $('groupTiles').offsetHeight + 6),
    bottom: document.querySelector('.dock').offsetHeight + 24 + ($('stop').hidden ? 0 : $('stop').offsetHeight) + (wide ? 0 : Math.max(...[$('hints'), $('chat')].map((s) => (s.hidden ? 0 : s.offsetHeight + 8)))),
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
    const text = isQuiet() ? '' : voice(obj, withNames(field.list()));
    $('voice').hidden = !text;
    $('voice').textContent = `“${text}”`;
  }
  if (document.activeElement !== $('label')) $('label').value = labelOf(obj);
  $('label').placeholder = KINDS[obj.kind].name;
  const point = compass(obj.a);
  $('heading').textContent = point.short;
  $('heading').setAttribute('aria-label', `Virado para ${point.name}`);
  $('fieldSize').value = Math.round(obj.field * 100);
  $('poses').hidden = !KINDS[obj.kind].person;
  for (const b of $('poses').children) b.setAttribute('aria-pressed', String(b.dataset.pose === obj.pose));
  for (const b of $('colors').children) b.setAttribute('aria-pressed', String(b.dataset.color === obj.color));
  renderStand(obj);
  const locked = !canMove(obj.id);
  for (const el of $('panel').querySelectorAll('[data-edit] button, [data-edit] input, button[data-edit], input[data-edit]')) el.disabled = locked;
  // Quem representa muda o lugar, a direção e a postura, e mais nada.
  if (inGroup) for (const el of [$('label'), $('fieldSize'), $('remove'), ...$('colors').children]) el.disabled = true;
}

function renderView() {
  const id = field.looking();
  $('lookBar').hidden = !id;
  if (isHost) renderHints();
  if (id) {
    const o = field.get(id);
    $('lookText').textContent = `Está a ver a partir de ${labelOf(o) || KINDS[o.kind].name}. Arraste para olhar à volta.`;
  }
  renderPanel();
}

// ---------- Sugestões (só para o terapeuta) ----------

const QUIET_MS = 10000;
let movedAt = 0;
let quietTimer;
let hintsAsked = false;
/** No modo silencioso, as vozes esperam que o campo fique parado. */
const isQuiet = () => quietMode.get() && Date.now() - movedAt < QUIET_MS;
let hintTimer;
let hintsShown = '';

function showHints(open) {
  const was = !$('hints').hidden;
  $('hints').hidden = !open;
  if (!open) hintsAsked = false;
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
  const hints = named(namedCase, readField(field.list()));
  $('hintsOpen').hidden = !$('hints').hidden || !!field.looking();
  const silent = quietMode.get();
  $('hintAsk').hidden = !silent || hintsAsked;
  $('hintBody').hidden = silent && !hintsAsked;
  $('hintsOpen').textContent = hints.length && !silent ? `Sugestões (${hints.length})` : 'Frases e soluções';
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
  first = practiceCase ? startObjects(practiceCase) : study?.first ?? null;
  $('exportStudy').hidden = !!practiceCase;
  if (lesson) {
    exercise = mountLesson($('caseBox'), lesson, {
      onStep() {
        field.select(null);
        renderPractice();
        $('hints').scrollTop = 0;
      },
      onFinish: finish,
    });
  } else exercise = !practiceCase ? mountStudy($('caseBox'), { name: study?.name, note: study?.note, comment: study?.comment, onEdit: store, onFinish: leavePractice }) : mountPractice($('caseBox'), practiceCase, {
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
  // Num caso o campo é o do caso: os códigos ficam para o campo livre.
  for (const id of ['codeTitle', 'getCode', 'useCode']) $(id).hidden = !!practiceCase;
  net = connectLocal({
    sid, onMessage, objects: practiceCase ? first : study?.objects ?? [],
    onStatus(ok) { online = ok; renderStatus(); renderControls(); },
  });
  showTab('case');
  showHints(true);
}

function renderPractice() {
  const { done, total, found, stepDone, stopped } = exercise.update(field.list(), { looking: !!field.looking(), above: field.isFromAbove(), quiet: isQuiet() });
  if (lesson) {
    $('hintsOpen').textContent = exercise.label();
    if (stepDone && $('hints').hidden) toast('Feito. Continue no botão do passo, em baixo.');
    return;
  }
  $('hintsOpen').textContent = !practiceCase ? (found && !quietMode.get() ? `Estudo: ${found} ${found === 1 ? 'dinâmica' : 'dinâmicas'}` : 'Ver o estudo')
    : exercise.revealed && !total ? 'Ver o caso' : exercise.revealed || exercise.open ? `Caso: ${done} de ${total} movimentos` : 'Ver o caso';
  if (stopped) {
    field.select(null);
    showHints(true);
    exercise.showQuestion();
    toast('Pare. Aconteceu alguma coisa com quem está à sua frente.');
  } else if (exercise.revealed && !practiceCase?.decision && total && done === total && !allDone) toast('Os movimentos propostos estão feitos. Veja o que dizem os representantes.');
  allDone = done === total;
}

// Quem vem de uma lição do curso volta à mesma lição.
const course = PRACTICE_ONLY && practising ? /^(?:[me]\d+b?\/\d+|pratica)$/.exec(new URLSearchParams(location.search).get('curso') ?? '')?.[0] : null;
if (course) {
  $('leavePractice').textContent = 'Voltar ao curso';
  $('courseBack').hidden = false;
  $('courseBack').addEventListener('click', leavePractice);
}
function leavePractice() {
  save();
  leave();
  location.href = course ? `curso.html#${course}` : practiceCase && !lesson ? PATHS.cases : PATHS.practice;
}
$('leavePractice').addEventListener('click', leavePractice);
$('restart').addEventListener('click', () => {
  closeSheets();
  field.select(null);
  net.send({ t: 'load', objects: first });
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
$('exportStudy').addEventListener('click', () => {
  closeSheets();
  save();
  const study = studies.get(key);
  if (study) exportStudy(study);
  else toast('O estudo ainda está vazio. Coloque alguém no campo primeiro.');
});

// ---------- Relógio, só para o terapeuta ----------

const LENGTHS = [30, 45, 50, 60, 75, 90, 120];
const WARN_MINUTES = 10;
let clock = { startedAt: null, endsAt: null, minutes: 60 };
let warned = null;
function renderClock() {
  const { startedAt, endsAt, minutes } = clock;
  $('duration').replaceChildren(...[...new Set([...LENGTHS, minutes])].sort((a, b) => a - b).map((n) => new Option(`${n} minutos`, n, false, n === minutes)));
  tickClock();
  $('clock').hidden = !startedAt || !endsAt;
}
function tickClock() {
  const { startedAt, endsAt } = clock;
  if (!startedAt) return;
  const left = Math.ceil((endsAt - Date.now()) / 60000);
  $('clock').textContent = left > 0 ? `${left === 1 ? 'Falta' : 'Faltam'} ${left} min` : left > -1 ? 'Chegou a hora' : `Passam ${-left} min`;
  $('clock').classList.toggle('soon', left <= WARN_MINUTES);
  // Um aviso por hora de fim: mudar a duração volta a avisar.
  if (left <= WARN_MINUTES && left > 0 && warned !== endsAt) {
    warned = endsAt;
    toast(`${left === 1 ? 'Falta 1 minuto' : `Faltam ${left} minutos`}. É altura de ir fechando.`);
  }
}
setInterval(tickClock, 5000);
$('duration').addEventListener('change', (e) => net.send({ t: 'duration', minutes: Number(e.target.value) }));

// ---------- Código para continuar noutro dia ----------

let askedCode = '';
const dayText = (ms) => new Date(ms).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
function showCode(code) {
  lastCode = code;
  if (isHost && $('codeDialog').open) return void ($('codeValue').value = code);
  $('codeValue').value = code;
  $('codeNote').textContent = '';
  $('codeText').textContent = practising
    ? 'Leva o campo tal como está agora, sem as notas. Serve para o abrir noutro aparelho, noutro dia ou numa sessão. Não vai cifrado: quem o tiver pode ler os nomes, por isso use nomes inventados.'
    : isHost
    ? 'Leva o campo tal como está agora. Os nomes vão cifrados: só este site o abre. Este site não guarda nenhuma cópia.'
    : 'Guarde este código. Na próxima sessão, cole-o ao entrar e o campo volta a ficar como está agora.';
  if (!$('codeDialog').open) $('codeDialog').showModal();
}
$('getCode').addEventListener('click', () => { closeSheets(); net.send({ t: 'code' }); });
$('codeCopy').addEventListener('click', () => copyText($('codeValue').value, $('codeNote'), $('codeValue')));
$('codeShare').addEventListener('click', () => {
  $('codeNote').textContent = !peer ? 'O cliente não está na sessão. Copie o código e envie-lho.'
    : net.send({ t: 'code', share: true }) ? 'O cliente tem agora o código no ecrã.' : 'Sem ligação. Tente de novo dentro de momentos.';
});
$('useCode').addEventListener('click', () => { closeSheets(); $('useCodeValue').value = ''; $('useCodeDialog').showModal(); });
$('useCodeClose').addEventListener('click', () => $('useCodeDialog').close());
$('useCodeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (net.send({ t: 'resume', code: $('useCodeValue').value })) $('useCodeDialog').close();
  else toast('Sem ligação ao servidor. Tente de novo dentro de momentos.');
});
$('askCodeYes').addEventListener('click', () => net.send({ t: 'resume', code: askedCode }));

// ---------- Modo silencioso e comparação de imagens ----------

$('quiet').checked = quietMode.get();
$('quiet').addEventListener('change', (e) => {
  quietMode.set(e.target.checked);
  hintsAsked = false;
  hintsShown = '';
  renderHints();
  renderPanel();
  toast(e.target.checked ? 'As vozes esperam dez segundos e as sugestões só aparecem quando as pedir.' : 'Vozes e sugestões aparecem logo.');
});
$('hintShow').addEventListener('click', () => { hintsAsked = true; renderHints(); });

/** O campo tal como o cliente o colocou, antes dos movimentos. */
let first = isHost && !practising ? readSession(sessionId)?.first ?? null : null;
function renderCompare() {
  const now = field.list();
  $('compareNone').hidden = !!first;
  $('compareBox').hidden = $('compareSave').hidden = !first;
  $('markFirst').textContent = first ? 'Trocar a inicial pela atual' : 'Guardar a imagem atual como inicial';
  $('markFirst').className = first ? 'plain' : 'primary';
  $('markFirst').disabled = !now.length;
  $('compareChanges').replaceChildren();
  if (!first) return;
  $('compareBox').replaceChildren(...[['Inicial', first], ['Atual', now]].map(([title, list]) => {
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.textContent = title;
    figure.append(caption, map(list, { names: true, labelOf }));
    return figure;
  }));
  const list = document.createElement('ul');
  const found = changes(withNames(first), withNames(now));
  list.append(...(found.length ? found : ['Nada mudou desde a imagem inicial.']).map((text) => Object.assign(document.createElement('li'), { textContent: text })));
  $('compareChanges').append(list);
}
$('compare').addEventListener('click', () => { closeSheets(); renderCompare(); $('compareDialog').showModal(); });
$('markFirst').addEventListener('click', () => {
  first = field.list().map((o) => ({ ...o }));
  store({ first });
  renderCompare();
});
$('compareSave').addEventListener('click', async () => {
  download(await comparePng(first, field.list(), labelOf), `inicial-e-atual-${new Date().toISOString().slice(0, 10)}.png`);
});
$('importFile').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = '';
  closeSheets();
  if (!file) return;
  try {
    const { objects, first: start } = await importSession(file);
    if (start) store({ first: first = start });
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
$('leave').addEventListener('click', () => { closeSheets(); $('endCodeRow').hidden = !field.list().length; $(isHost ? 'endDialog' : 'leaveDialog').showModal(); });
$('endYes').addEventListener('click', () => { if (!net.send({ t: 'end', code: $('endCode').checked })) toast('Sem ligação ao servidor. Tente de novo dentro de momentos.'); });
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
  $('empty').hidden ||= !!veil && !isHost;
  $('emptyText').textContent = canMove()
    ? 'O campo está vazio. Comece por colocar quem representa o cliente.'
    : 'O campo está vazio. O terapeuta vai colocar os representantes.';
  $('stop').hidden = isHost || observing() || !!veil;
  $('add').disabled = !canMove();
  $('undo').disabled = !canMove() || !canUndo;
  $('guestMoves').checked = guestCanMove;
  $('clear').disabled = $('getCode').disabled = !list.length;
  if (!practising) $('useCode').hidden = inGroup;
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
  // Na barra de colocar, Enter já aciona o botão que tem o foco.
  if (placing && e.key === 'Enter' && !e.repeat && !e.target.closest('button')) { e.preventDefault(); return placeAtCentre(); }
  if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && field.list().length) {
    const list = field.list();
    return field.select(list[(list.findIndex((x) => x.id === field.selected()) + 1) % list.length].id);
  }
  const o = field.get(field.selected());
  if (!o || !canMove(o.id) || e.ctrlKey || e.metaKey) return;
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
