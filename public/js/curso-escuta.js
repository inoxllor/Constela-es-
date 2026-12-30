// Treinar a escuta: frases de clientes, por tema, com três respostas possíveis em cada uma.
import { THEMES } from './casos.js';
import { bullets, el, link } from './curso-dom.js';
import { LISTENING } from './curso-escuta-frases.js';
import { hear } from './curso-licao.js';
import { heardCount, saveHeard } from './curso-progresso.js';

const count = (theme) => `${heardCount(theme)} de ${LISTENING[theme].length}`;

export function listening(theme, show) {
  const names = Object.keys(LISTENING);
  if (!LISTENING[theme]) {
    return show('Treinar a escuta',
      el('p', { className: 'lead', textContent: 'O cliente diz uma frase. O que respondia? Escolha e veja o efeito de cada resposta.' }),
      el('ul', { className: 'sheets themes' }, ...names.map((id) => el('li', {}, link(`#escuta/${id}`, THEMES[id]), el('span', { textContent: `Boa resposta encontrada em ${count(id)}` })))),
      el('section', {}, el('h2', { textContent: 'Três coisas a lembrar' }),
        bullets(['Repita as palavras da pessoa, espere e pergunte.', 'Uma explicação cedo demais fecha a conversa.', 'Se a pessoa não reconhecer nada, largue a pista.']),
        link('#m8/10', 'Ler: escutar as palavras do cliente', 'next')));
  }
  const status = el('p', { className: 'help' });
  status.setAttribute('role', 'status');
  const update = () => { status.textContent = `Boa resposta encontrada em ${count(theme)} frases.`; };
  update();
  const next = names[(names.indexOf(theme) + 1) % names.length];
  return show(`Escuta: ${THEMES[theme].toLowerCase()}`,
    el('p', { className: 'lead', textContent: 'Leia cada frase em voz alta antes de escolher. As outras respostas não são todas más: algumas vêm só cedo demais.' }),
    ...LISTENING[theme].map((x, i) => hear(x, (right) => { saveHeard(`${theme}-${i}`, right); update(); })), status,
    el('p', { className: 'help', textContent: 'As frases são inventadas para estudo.' }),
    el('div', { className: 'actions' }, link('#', 'Voltar ao curso', 'primary'), link(`#escuta/${next}`, `Outro tema: ${THEMES[next].toLowerCase()}`, 'plain')));
}
