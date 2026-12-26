// Tutorial interativo: cada passo reconhece sozinho quando foi feito.
import { questions } from './pratica.js';

const moved = (o, before) => before && Math.hypot(o.x - before.x, o.z - before.z) > 0.4;
const turned = (o, before) => before && Math.cos(o.a - before.a) < 0.97;
const restyled = (o, before) => before && (o.pose !== before.pose || Math.abs(o.field - before.field) > 0.1);
/** Alguém mudou desde o início do passo. */
const anyone = (change) => ({ objects, before }) => objects.some((o) => change(o, before.find((b) => b.id === o.id)));
const where = (test) => ({ objects }) => test(questions(objects));

export const LESSONS = [
  {
    id: 'licao-campo', title: 'Conhecer o campo', line: 'Colocar, mover, rodar e mudar o ponto de vista. Cerca de cinco minutos.', people: [],
    steps: [
      ['Colocar alguém', 'Toque em “Colocar”, escolha “Cliente” e toque no campo. Se arrastar antes de levantar o dedo, escolhe também a direção.', where((q) => q.has('Cliente'))],
      ['Trazer mais uma pessoa', 'Faça o mesmo com “Mãe”. O nome pode ser mudado depois, no painel que se abre. Pôr o papel no nome ajuda a leitura: “Ana (mãe)”.', where((q) => q.has('Mãe'))],
      ['Mover', 'Arraste uma das figuras para outro lugar do campo.', anyone(moved)],
      ['Rodar', 'Toque numa figura e puxe a esfera branca à frente dela. Também pode usar as setas do painel. A luz no chão mostra para onde olha.', anyone(turned)],
      ['Postura e campo', 'No painel, mude a postura para “Olha o chão” ou “Deitado”, ou mexa no cursor “Campo”, que alarga a presença da figura.', anyone(restyled)],
      ['Ver pelos olhos de alguém', 'Toque numa figura e depois em “Ver a partir daqui”. Repare no que essa pessoa vê, e no que não vê. Para sair, toque em “Voltar ao campo”.', ({ view }) => view.looking],
      ['Ver de cima', 'Toque em “De cima”, em baixo. É a melhor vista para comparar distâncias.', ({ view }) => view.above],
    ],
    end: 'Já conhece os gestos todos. Se se enganar, “Anular” volta atrás um passo de cada vez.',
  },
  {
    id: 'licao-leitura', title: 'Ler um campo', line: 'Olhar, distância, apoio e o lugar no meio, com os representantes a responder.',
    people: [['Mãe', 'mulher', -1.6, -1, 180], ['Cliente', 'pessoa', 1, 1, 0]],
    steps: [
      ['Quem vê quem', 'Mãe e Cliente estão no campo, mas nenhum vê o outro. Vire Cliente para a mãe. Depois toque em Cliente e leia o que diz.', where((q) => q.sees('Cliente', 'Mãe'))],
      ['O olhar devolvido', 'Cliente procura, mas não é visto. Vire a mãe para Cliente e compare o que cada um diz agora.', where((q) => q.sees('Cliente', 'Mãe') && q.sees('Mãe', 'Cliente'))],
      ['A distância', 'Aproxime-os aos poucos, sem os encostar. Perto demais também se sente.', where((q) => q.near('Cliente', 'Mãe', 2) && !q.near('Cliente', 'Mãe', 0.6))],
      ['Apoio atrás', 'Vire Cliente para o lado oposto, com a mãe atrás a olhar. É a imagem da força que vem dos pais.', where((q) => q.behind('Mãe', 'Cliente'))],
      ['O lugar no meio', 'Coloque “Pai” do outro lado e deixe Cliente entre os dois. Leia o que Cliente diz neste lugar.', where((q) => q.between('Cliente', 'Mãe', 'Pai'))],
      ['Sair do meio', 'Tire Cliente do meio, para um lugar de onde veja os dois. É um movimento pequeno que muda o campo todo.',
        where((q) => q.has('Pai') && !q.between('Cliente', 'Mãe', 'Pai') && q.faces('Cliente', 'Mãe') && q.faces('Cliente', 'Pai'))],
    ],
    end: 'Estas leituras são hipóteses. Numa sessão, o que o cliente sente vem sempre primeiro. A seguir, experimente um caso.',
  },
];

export const lessonById = (id) => LESSONS.find((l) => l.id === id);
