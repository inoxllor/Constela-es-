// O campo que se move na entrada: três imagens de uma família inventada.
import { button, el } from './curso-dom.js';
import { frameBox } from './curso-imagem.js';
import { stage } from './curso-movimento.js';

const SCENE = {
  clients: ['Rui'],
  frames: [
    ['Todos olham para o mesmo lugar, e não está lá ninguém.', [['Pai', 'homem', -0.6, -1.2, 72], ['Mãe', 'mulher', -2.1, -0.6, 78], ['Rui', 'homem', -1.1, 0.9, 118]]],
    ['Aparece a avó, de quem não se falava.', [['Pai', 'homem', -0.6, -1.2, 'Avó'], ['Mãe', 'mulher', -2.1, -0.6, 'Avó'], ['Rui', 'homem', -1.1, 0.9, 'Avó'], ['Avó', 'mulher', 2, -0.7, 'Pai']]],
    ['A avó tem um lugar, e Rui pode olhar para a frente.', [['Pai', 'homem', 0.2, -0.9, 'Rui'], ['Mãe', 'mulher', -1.4, -0.8, 'Rui'], ['Rui', 'homem', -0.6, 0.9, 0], ['Avó', 'mulher', 1.5, -1.4, 'Pai']]],
  ],
};
const PAUSE = 5000;

export function scene() {
  const field = stage(SCENE, frameBox(SCENE.frames));
  const caption = el('p', { textContent: SCENE.frames[0][0] });
  let at = 0;
  let timer = 0;
  const show = (i) => { at = i; field.go(at); caption.textContent = SCENE.frames[at][0]; };
  const next = () => show((at + 1) % SCENE.frames.length);
  const toggle = button('', 'ghost', () => (timer ? pause() : play()));
  // Enquanto anda sozinho, a legenda não interrompe quem usa leitor de ecrã.
  function play() {
    timer = setInterval(() => { if (!document.hidden) next(); }, PAUSE);
    toggle.textContent = 'Parar o movimento';
  }
  function pause() {
    clearInterval(timer);
    timer = 0;
    toggle.textContent = 'Ver o movimento';
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    caption.setAttribute('role', 'status');
    return [field.svg, el('div', { className: 'hero-say' }, caption, button('Imagem seguinte', 'ghost', next))];
  }
  play();
  return [field.svg, el('div', { className: 'hero-say' }, caption, toggle)];
}
