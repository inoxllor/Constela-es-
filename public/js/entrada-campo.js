// O campo da entrada: três imagens de uma família inventada, tal como aparece no campo 3D.
import { button, el } from './curso-dom.js';

const SHOTS = [
  ['Todos olham para o mesmo lugar, e não está lá ninguém.', 'Um campo com três bonecos: a mãe, o pai e Rui. Olham os três para a direita.'],
  ['Aparece a avó, de quem não se falava.', 'A avó está agora à direita, no lugar para onde os três olhavam.'],
  ['A avó tem um lugar, e Rui pode olhar para a frente.', 'Os pais olham para Rui, a avó está ao lado do pai, e Rui olha para a frente.'],
];
const PAUSE = 5000;

/** box já traz a primeira imagem, para aparecer logo. As outras vêm a seguir. */
export function scene(box) {
  const view = box.querySelector('.hero-shots');
  const first = view.querySelector('img');
  const images = [first, ...SHOTS.slice(1).map((_, i) => el('img', { alt: '', width: first.width, height: first.height, src: first.src.replace('entrada-1', `entrada-${i + 2}`) }))];
  view.replaceChildren(...images);
  const caption = el('p');
  let at = 0;
  let timer = 0;
  const show = (i) => {
    at = i;
    images.forEach((img, n) => { img.classList.toggle('on', n === at); });
    const [text, seen] = SHOTS[at];
    caption.textContent = text;
    view.setAttribute('aria-label', seen);
  };
  const next = () => show((at + 1) % SHOTS.length);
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
  show(0);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) caption.setAttribute('role', 'status'); else play();
  box.append(el('div', { className: 'hero-say' }, caption, calm ? button('Imagem seguinte', 'ghost', next) : toggle));
}
