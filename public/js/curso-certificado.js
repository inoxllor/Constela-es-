// Certificado de participação: uma folha A4 para quem passou no teste final. O nome fica só neste navegador.
import { el, link } from './curso-dom.js';
import { make, outline } from './curso-imagem.js';
import { MODULES } from './curso-modulos.js';
import { bestPass, mark } from './curso-prova.js';
import { read, save } from './curso-progresso.js';

/** O programa: uma linha por módulo, a par do título. */
export const PROGRAMME = {
  m1: 'O que é, de onde vem e o que não é',
  m2: 'Factos, observações e genograma',
  m3: 'Pertença, ordem e equilíbrio',
  m4: 'Lealdades e tipos de sentimento',
  m5: 'Tomar a vida, adoção e pais separados',
  m6: 'Dar e receber, e quem veio antes',
  m7: 'Luto, reparação e o que contar aos filhos',
  m7b: 'Quando parar e para quem encaminhar',
  m8: 'Da primeira pergunta ao fecho',
  m9: 'Figuras, campo virtual e segurança',
  m10: 'Consentimento, dados pessoais e estudos',
};
const NO_NAME = 'O seu nome';

/** O aluno fecha o círculo com os onze módulos, todos virados para o centro. Losango: sexo por indicar. */
function circle() {
  const svg = make('svg', { viewBox: '-23 -23 46 46', class: 'cert-circle', 'aria-hidden': 'true' }, make('circle', { r: 17, class: 'ring' }));
  const n = MODULES.length + 1;
  for (let i = 0; i < n; i++) {
    const turn = (i * 360) / n;
    const a = ((turn + 90) * Math.PI) / 180;
    const kind = !i ? 'pessoa' : i % 2 ? 'homem' : 'mulher';
    const g = make('g', { transform: `translate(${17 * Math.cos(a)} ${17 * Math.sin(a)})`, ...(!i && { class: 'student' }) },
      make('path', { d: 'M-1.2 -.8L0 -3.2L1.2 -.8Z', transform: `rotate(${turn})` }));
    if (!i) g.append(outline(kind, 2.2, { class: 'outer' }));
    g.append(outline(kind, 1.55, {}));
    svg.append(g);
  }
  return svg;
}

export function certificate(show) {
  const best = bestPass(read().results);
  if (!best) {
    return show('Certificado de participação', el('section', { className: 'panel' },
      el('p', { textContent: 'O certificado fica disponível neste navegador depois de passar no teste final.' }),
      link('#teste', 'Ir para o teste final', 'primary')));
  }
  const input = el('input', { id: 'certName', value: read().name, maxLength: 80, autocomplete: 'name' });
  const note = el('p', { className: 'note' });
  note.setAttribute('role', 'status');
  const shown = el('p', { className: 'cert-name' });
  const clean = () => input.value.trim().replace(/\s+/g, ' ');
  const update = () => {
    shown.textContent = clean() || NO_NAME;
    shown.classList.toggle('missing', !clean());
  };
  input.addEventListener('input', () => { save({ name: clean() }); note.textContent = ''; update(); });
  update();
  const form = el('form', { className: 'panel noprint' },
    el('div', { className: 'search' }, el('label', { htmlFor: 'certName', textContent: 'Nome a pôr no certificado' }), input),
    el('p', { className: 'help', textContent: 'O nome fica só neste navegador. Para guardar em PDF, escolha “Guardar como PDF” na janela de impressão.' }), note,
    el('div', { className: 'actions' }, el('button', { type: 'submit', className: 'primary', textContent: 'Imprimir ou guardar em PDF' }), link('#', 'Voltar aos módulos', 'plain')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (clean()) return print();
    note.textContent = 'Escreva primeiro o nome.';
    input.focus();
  });
  const facts = [['Nota', `${mark(best)} valores em 20`], ['Teste final', `${best.right} certas em ${best.total}`],
    ['Data', new Date(best.at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })]];
  const paper = el('article', { className: 'cert' },
    el('header', {}, el('h2', { textContent: 'Certificado de\u00a0participação' }), circle()),
    shown,
    el('p', {}, 'participou no ', el('strong', { textContent: 'Curso de introdução às constelações familiares' }), ' e passou no teste final.'),
    el('dl', { className: 'cert-facts' }, ...facts.map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))),
    el('h3', { textContent: 'Programa' }),
    el('ol', { className: 'cert-list' }, ...MODULES.map((m) => el('li', {}, el('strong', { textContent: m.title }), el('span', { textContent: PROGRAMME[m.id] })))),
    el('footer', {}, el('strong', { textContent: 'O Lugar de Cada Um' }),
      el('p', { textContent: 'Curso livre e gratuito, feito em linha e em estudo autónomo. O teste é feito sem vigilância. Este certificado não é um certificado de formação profissional e não habilita a trabalhar com clientes.' })));
  const h1 = show('O seu certificado', form, paper);
  h1.classList.add('noprint');
  return h1;
}
