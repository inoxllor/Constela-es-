// Leitor do áudio de um módulo. O áudio nativo continua a tocar com o ecrã bloqueado.
import { button, el, link } from './curso-dom.js';
import { read, saveListening } from './curso-progresso.js';
import { PRACTICE_ONLY } from './site.js';

const SPEEDS = [1, 1.25, 1.5, 0.85];
const speedText = (n) => `Velocidade: ${String(n).replace('.', ',')}×`;

/** O texto do áudio, pedido só quando alguém o abre. Se falhar, fechar e abrir volta a pedir. */
function transcript(src) {
  const body = el('div', {});
  const box = el('details', { className: 'transcript' }, el('summary', { textContent: 'Ler o texto do áudio' }), body);
  let asked = false;
  box.addEventListener('toggle', async () => {
    if (!box.open || asked) return;
    asked = true;
    body.replaceChildren(el('p', { textContent: 'A abrir o texto…' }));
    try {
      const answer = await fetch(src);
      if (!answer.ok) throw new Error(String(answer.status));
      body.replaceChildren(...(await answer.text()).trim().split('\n').map((t) => el('p', { textContent: t })));
    } catch {
      asked = false;
      body.replaceChildren(el('p', { className: 'note', textContent: 'Não foi possível abrir o texto. Feche e tente outra vez.' }));
    }
  });
  return box;
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const NS = 'http://www.w3.org/2000/svg';
/** Um botão redondo com um desenho. O nome é o que se ouve no leitor de ecrã. */
function round(name, path, className, onClick) {
  const b = button('', className, onClick);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(NS, 'path');
  svg.append(shape);
  b.append(svg);
  b.show = (label, d) => { b.setAttribute('aria-label', label); shape.setAttribute('d', d); };
  b.show(name, path);
  return b;
}
const PLAY = 'M8 5.5v13l10.5-6.5z';
const PAUSE = 'M8.5 6v12M15.5 6v12';
const BACK = 'M4 5v5h5M4.6 10a8 8 0 1 1-.6 4';
const AHEAD = 'M20 5v5h-5M19.4 10a8 8 0 1 0 .6 4';

/** Guarda o áudio no aparelho, para o leitor o abrir sem rede. Só onde o site também abre sem rede. */
function keeper(src) {
  if (!PRACTICE_ONLY || !('caches' in window) || !('serviceWorker' in navigator)) return null;
  const OFF = 'Guardar para ouvir sem rede';
  const ON = 'Guardado. Retirar do aparelho';
  const b = button(OFF, 'plain', async () => {
    b.disabled = true;
    try {
      const box = await caches.open('audio');
      if (b.textContent === ON) { await box.delete(src); b.textContent = OFF; } else {
        b.textContent = 'A guardar…';
        const answer = await fetch(src);
        if (answer.status !== 200) throw new Error(String(answer.status));
        await box.put(src, answer);
        b.textContent = ON;
      }
    } catch { b.textContent = 'Não foi possível guardar. Tentar outra vez'; }
    b.disabled = false;
  });
  caches.open('audio').then((box) => box.match(src)).then((found) => { if (found) b.textContent = ON; }).catch(() => {});
  return b;
}

export function listen(m, signal) {
  const { src, minutes, script } = m.audio;
  const audio = el('audio', { preload: 'none', src });
  const kept = read().audio?.[m.id] ?? 0;
  audio.addEventListener('loadedmetadata', () => { if (kept > 5 && kept < audio.duration - 5) audio.currentTime = kept; }, { once: true });
  // Antes de o áudio abrir ainda não se sabe a duração certa: vale a anunciada.
  const total = () => (Number.isFinite(audio.duration) ? audio.duration : minutes * 60);
  const jump = (step) => { audio.currentTime = Math.max(0, Math.min(total(), audio.currentTime + step)); };
  let noted = 0;
  const note = () => { noted = Date.now(); saveListening(m.id, audio.ended ? 0 : Math.floor(audio.currentTime)); };
  audio.addEventListener('timeupdate', () => { if (Date.now() - noted > 5000) note(); });
  for (const type of ['pause', 'ended']) audio.addEventListener(type, note);
  audio.addEventListener('error', () => { status.textContent = 'Não foi possível abrir o áudio. Verifique a ligação e tente outra vez.'; });
  // Nome e botões no ecrã bloqueado e no rádio do carro.
  audio.addEventListener('play', () => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: m.title, artist: 'Curso de introdução às constelações familiares' });
    for (const [action, step] of [['seekbackward', -15], ['seekforward', 30]]) {
      navigator.mediaSession.setActionHandler(action, () => jump(step));
    }
  });
  // Ao mudar de página o leitor sai do ecrã: para, em vez de ficar a tocar sem controlos.
  signal.addEventListener('abort', () => audio.pause());
  const status = el('p', { className: 'note' });
  status.setAttribute('role', 'status');
  let at = 0;
  const speed = button(speedText(1), 'plain', () => { at = (at + 1) % SPEEDS.length; audio.playbackRate = SPEEDS[at]; speed.textContent = speedText(SPEEDS[at]); });
  const play = round('Ouvir', PLAY, 'play', () => {
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  });
  const line = el('input', { type: 'range', min: 0, max: total(), step: 1, value: kept });
  line.setAttribute('aria-label', 'Posição no áudio');
  const time = el('span', { className: 'time' });
  const draw = () => {
    const now = audio.readyState ? audio.currentTime : kept;
    line.max = total();
    line.value = now;
    line.style.setProperty('--done', `${(now / total()) * 100}%`);
    line.setAttribute('aria-valuetext', `${clock(now)} de ${clock(total())}`);
    time.textContent = `${clock(now)} / ${clock(total())}`;
    play.show(audio.paused ? 'Ouvir' : 'Pausar', audio.paused ? PLAY : PAUSE);
    play.classList.toggle('on', !audio.paused);
  };
  for (const type of ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended', 'seeked']) audio.addEventListener(type, draw);
  // Quem escolhe um ponto antes de o áudio abrir começa aí.
  line.addEventListener('input', () => {
    const to = Number(line.value);
    if (audio.readyState) audio.currentTime = to;
    else { audio.addEventListener('loadedmetadata', () => { audio.currentTime = to; }, { once: true }); audio.preload = 'metadata'; audio.load(); }
  });
  draw();
  const controls = el('div', { className: 'player-bar' }, round('Recuar 15 segundos', BACK, 'skip', () => jump(-15)), play, round('Avançar 30 segundos', AHEAD, 'skip', () => jump(30)), line, time);
  const keep = keeper(src);
  return el('section', { className: 'panel listen noprint' }, el('h2', { textContent: 'Ouvir este módulo' }),
    el('p', { textContent: `Conversa de ${minutes} minutos, com vozes geradas por computador.` }), audio, controls, status,
    // Recolhido, para a lição começar mais perto do topo no telemóvel.
    el('div', { className: 'extras' }, transcript(script), el('details', { className: 'transcript' }, el('summary', { textContent: 'Mais opções' }), el('div', { className: 'actions' }, speed, ...(keep ? [keep] : []), Object.assign(link(src, 'Descarregar o ficheiro', 'plain'), { download: `Constelacoes ${m.id}.mp3` })))));
}
