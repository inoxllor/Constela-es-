// Os vídeos do canal "O Lugar de Cada Um", por módulo. São só ligações: nada do YouTube carrega nesta página.
import { el, link } from './curso-dom.js';

const PLAYLIST = 'https://www.youtube.com/playlist?list=PLKBg8QlYtCy4';
const PLAY = (id) => `https://www.youtube.com/watch?v=${id}`;
const UNCLE = ['ohoIbnJUsJ0', 'O tio de que ninguém fala', '2 min 9 s'];
/** Módulo: [vídeo no YouTube, título, duração]. Só entram vídeos já públicos. */
export const VIDEOS = {
  m1: [['PyALZ1-408Q', 'O que é constelação familiar?', '5 min 28 s']],
  m2: [['_FbGIfmmo34', 'Quem falta na sua família?', '2 min 9 s']],
  m3: [['Zj_wUcLWOgE', 'Ordens do amor: regra ou pergunta?', '2 min 9 s']],
  m4: [UNCLE],
  m5: [
    ['zTQzCZfjTiU', 'Quando os pais discutem e a filha fica no meio', '2 min 31 s'],
    ['h47RlcBZYII', 'Quando os filhos cuidam dos pais', '2 min 2 s'],
    ['WygpPsOMraQ', 'Mãe e filha: o movimento interrompido', '1 min 56 s'],
  ],
  m6: [
    ['gXZjQuOUE3M', 'Casal distante: quando já não olham um para o outro', '1 min 52 s'],
    ['xovztpSmEeY', 'Ex, enteada e novo casal: quem veio antes?', '1 min 40 s'],
  ],
  m7: [UNCLE],
  m10: [['A1jYIU0Ls_8', 'Constelação familiar funciona?', '1 min 50 s']],
};

const out = (href, text, className) => Object.assign(link(href, text, className), { rel: 'noopener' });

/** Os vídeos de um módulo, ou nada se ele não tiver nenhum. */
export function moduleVideos(id) {
  const list = VIDEOS[id];
  if (!list) return null;
  return el('section', { className: 'panel noprint' }, el('h2', { textContent: list.length === 1 ? 'Ver em vídeo' : 'Ver em vídeos' }),
    el('ul', {}, ...list.map(([video, title, time]) => el('li', {}, out(PLAY(video), title), ` (${time.replaceAll(" ", "\u00a0")})`))),
    el('p', { className: 'help', textContent: 'Abre no YouTube. As vozes são geradas por computador e os exemplos são inventados.' }));
}

/** O cartão da entrada do curso, com a lista toda. */
export const allVideos = () => el('section', { className: 'panel' }, el('h2', { textContent: 'Vídeos curtos' }),
  el('p', { textContent: 'Os temas do curso em poucos minutos, no canal O Lugar de Cada Um, no YouTube.' }),
  out(PLAYLIST, 'Ver os vídeos no YouTube', 'primary'));
