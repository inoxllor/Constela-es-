// Leitor do áudio de um módulo. O áudio nativo continua a tocar com o ecrã bloqueado.
import { button, el, link } from './curso-dom.js';
import { read, saveListening } from './curso-progresso.js';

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

export function listen(m, number, signal) {
  const { src, minutes, script } = m.audio;
  const audio = el('audio', { controls: true, preload: 'none', src });
  audio.setAttribute('aria-label', `Áudio do módulo ${number}`);
  const kept = read().audio?.[m.id] ?? 0;
  audio.addEventListener('loadedmetadata', () => { if (kept > 5 && kept < audio.duration - 5) audio.currentTime = kept; }, { once: true });
  let noted = 0;
  const note = () => { noted = Date.now(); saveListening(m.id, audio.ended ? 0 : Math.floor(audio.currentTime)); };
  audio.addEventListener('timeupdate', () => { if (Date.now() - noted > 5000) note(); });
  for (const type of ['pause', 'ended']) audio.addEventListener(type, note);
  audio.addEventListener('error', () => { status.textContent = 'Não foi possível abrir o áudio. Verifique a ligação e tente outra vez.'; });
  // Nome e botões no ecrã bloqueado e no rádio do carro.
  audio.addEventListener('play', () => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: `${number}. ${m.title}`, artist: 'Curso de constelações familiares' });
    for (const [action, step] of [['seekbackward', -15], ['seekforward', 30]]) {
      navigator.mediaSession.setActionHandler(action, () => { audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + step)); });
    }
  });
  // Ao mudar de página o leitor sai do ecrã: para, em vez de ficar a tocar sem controlos.
  signal.addEventListener('abort', () => audio.pause());
  const status = el('p', { className: 'note' });
  status.setAttribute('role', 'status');
  let at = 0;
  const speed = button(speedText(1), 'plain', () => { at = (at + 1) % SPEEDS.length; audio.playbackRate = SPEEDS[at]; speed.textContent = speedText(SPEEDS[at]); });
  return el('section', { className: 'panel listen noprint' }, el('h2', { textContent: 'Ouvir este módulo' }),
    el('p', { textContent: `Uma conversa de ${minutes} minutos, feita para ouvir sem olhar para o ecrã. As vozes são geradas por computador.` }), audio, status,
    el('div', { className: 'actions' }, speed, Object.assign(link(src, 'Descarregar para ouvir sem rede', 'plain'), { download: `Constelacoes modulo ${number}.mp3` })),
    transcript(script));
}
