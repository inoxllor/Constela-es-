// Casos fictícios para praticar. Textos próprios: nenhum vem de uma pessoa real.
// Cada representante: [nome, figura, x, z, direção em graus, postura].
// Direção: 0 olha para Sul, 90 para Este, 180 para Norte, 270 para Oeste.
import { KINDS } from './shared.js';

export const LEVELS = ['Iniciação', 'Intermédio', 'Avançado'];

export const CASES = [
  {
    id: 'triangulo', level: LEVELS[0], title: 'A filha que faz de ponte',
    line: 'Inês, 34 anos, atende o telefone sempre que os pais discutem.',
    story: '“Quando os meus pais se zangam, ligam-me os dois. Oiço um, oiço o outro, e no fim sou eu que não durmo.”',
    facts: ['É filha única.', 'Os pais vivem juntos, mas falam pouco.', 'Desde criança que leva recados de um para o outro.'],
    people: [['Mãe', 'mulher', -1.6, -0.5, 30], ['Pai', 'homem', 1.6, -0.5, -30], ['Cliente', 'pessoa', 0, -0.3, 0]],
    dynamic: 'triangulo',
    options: [
      ['interrompido', 'Não conseguiu chegar à mãe', 'Repare na distância: aqui o que pesa não é a falta de proximidade.'],
      ['triangulo', 'Está no meio do casal'],
      ['excluido', 'Falta alguém de quem não se fala', 'Nada na história aponta para uma ausência. Veja quem está entre quem.'],
    ],
    goals: [
      ['Cliente sai do meio dos pais', (q) => q.has('Cliente') && !q.between('Cliente', 'Mãe', 'Pai')],
      ['Mãe e pai ficam virados um para o outro', (q) => q.faces('Mãe', 'Pai') && q.faces('Pai', 'Mãe')],
      ['Cliente tem os dois à vista', (q) => q.faces('Cliente', 'Mãe') && q.faces('Cliente', 'Pai')],
    ],
    reflect: 'O que sentiu quando Cliente saiu do meio? Teve pressa de arranjar a relação dos pais?',
  },
  {
    id: 'casal', level: LEVELS[0], title: 'Costas com costas',
    line: 'Tiago, 45 anos, diz que vive com alguém que já não conhece.',
    story: '“Não discutimos. Dividimos as contas e as tarefas. Mas não me lembro da última vez que olhámos um para o outro.”',
    facts: ['Vivem juntos há doze anos.', 'Mudaram de cidade por causa do trabalho de Tiago.', 'O companheiro deixou lá o emprego e os amigos, e nunca falaram disso.'],
    people: [['Cliente', 'pessoa', -0.7, 0, 270], ['Companheiro', 'homem', 0.7, 0, 90]],
    dynamic: 'casal',
    options: [
      ['casal', 'O casal não se vê, e há algo por reconhecer'],
      ['amparo', 'Um cuida do outro como se fosse pai', 'Estão ao mesmo nível e nenhum está no lugar de apoio. Veja para onde olha cada um.'],
      ['forca', 'Dão força um ao outro', 'As costas podem dar apoio, mas aqui nenhum sabe do outro. Leia o que dizem os representantes.'],
    ],
    goals: [
      ['Cliente olha para o companheiro', (q) => q.sees('Cliente', 'Companheiro')],
      ['O companheiro olha para Cliente', (q) => q.sees('Companheiro', 'Cliente')],
    ],
    reflect: 'Quem virou primeiro, e porquê? O que teria de ser reconhecido antes de se poderem aproximar?',
  },
  {
    id: 'interrompido', level: LEVELS[0], title: 'O internamento',
    line: 'Rui, 41 anos, afasta-se sempre que alguém se aproxima.',
    story: '“Quero estar perto das pessoas. Mas quando chegam, há qualquer coisa em mim que se vira para o outro lado.”',
    facts: ['Com um ano esteve dois meses no hospital.', 'Naquele tempo a mãe só o podia ver através de um vidro.', 'A mãe conta que, no regresso, ele não a quis abraçar.'],
    people: [['Mãe', 'mulher', -2, -1.5, 0], ['Cliente', 'pessoa', 1.8, 1.5, 45]],
    dynamic: 'interrompido',
    options: [
      ['substituicao', 'Carrega uma dor que é da mãe', 'Para carregar a dor da mãe, teria de olhar para ela. Para onde olha Cliente?'],
      ['seguir', 'Quer ir atrás de alguém que morreu', 'Não há nenhuma morte na história. Pense no que aconteceu com um ano de idade.'],
      ['interrompido', 'O movimento para a mãe foi interrompido'],
    ],
    goals: [
      ['Cliente vira-se para a mãe', (q) => q.sees('Cliente', 'Mãe')],
      ['A mãe vê Cliente', (q) => q.sees('Mãe', 'Cliente')],
      ['Aproximam-se, aos poucos', (q) => q.near('Cliente', 'Mãe', 2)],
    ],
    reflect: 'A que ritmo fez a aproximação? Com um cliente, como saberia que estava a ir depressa demais?',
  },
  {
    id: 'excluido', level: LEVELS[1], title: 'O tio de que não se fala',
    line: 'Helena, 29 anos, sente-se a mais em todos os grupos.',
    story: '“Em qualquer sítio, acabo por achar que estou a mais. E ninguém me tratou mal.”',
    facts: ['A avó teve um filho que foi preso e saiu de casa.', 'As fotografias dele foram retiradas da sala.', 'Helena só soube que tinha esse tio aos vinte anos.'],
    people: [['Mãe', 'mulher', -1, -0.8, 0], ['Avó', 'mulher', 0.6, -1, 0], ['Cliente', 'pessoa', 0, 0.8, 200], ['Tio', 'homem', 3.2, -1.9, 100]],
    dynamic: 'excluido',
    options: [
      ['triangulo', 'Está no meio de um conflito', 'Cliente não está entre duas pessoas. Conte quem está no campo e quem olha para quem.'],
      ['excluido', 'Alguém foi excluído da família'],
      ['amparo', 'Faz de mãe da própria mãe', 'Nada na história o sugere. Repare em quem está mais longe.'],
    ],
    goals: [
      ['A avó olha para o tio', (q) => q.sees('Avó', 'Tio')],
      ['Cliente olha para o tio', (q) => q.sees('Cliente', 'Tio')],
      ['O tio aproxima-se da família', (q) => q.near('Tio', 'Avó', 2.1)],
    ],
    reflect: 'Dar um lugar não é aprovar o que a pessoa fez. Como diria isso a este cliente?',
  },
  {
    id: 'substituicao', level: LEVELS[1], title: 'O peso do pai',
    line: 'Nuno, 38 anos, vive com uma tristeza que não sabe explicar.',
    story: '“Tenho uma vida boa. Mas quando estou bem, lembro-me do meu pai e parece que não tenho direito.”',
    facts: ['O pai perdeu o próprio pai aos seis anos.', 'O pai nunca falou disso, e chora sem dizer porquê.', 'Em criança, Nuno ficava junto dele até passar.'],
    people: [['Pai', 'homem', 0, -0.5, 0, 'baixo'], ['Cliente', 'pessoa', 0, 1, 180]],
    dynamic: 'substituicao',
    options: [
      ['substituicao', 'Carrega um peso que é do pai'],
      ['interrompido', 'Não consegue ver o pai', 'É ao contrário: Cliente não tira os olhos do pai.'],
      ['casal', 'Há uma mágoa entre os dois', 'Não há zanga na história. Há alguém que olha para o chão e alguém que tenta ajudar.'],
    ],
    goals: [
      ['O avô entra e fica atrás do pai', (q) => q.behind('Avô', 'Pai')],
      ['O pai levanta os olhos', (q) => q.pose('Pai', 'pe')],
      ['Cliente recua e deixa espaço', (q) => q.has('Cliente') && q.has('Pai') && !q.near('Cliente', 'Pai', 2)],
    ],
    reflect: 'O que mudou quando o pai recebeu apoio? Que parte de si quis ajudar Cliente a ajudar?',
  },
  {
    id: 'amparo', level: LEVELS[1], title: 'Quem cuida de quem',
    line: 'Sofia, 31 anos, trata da mãe desde os dez.',
    story: '“A minha mãe diz que sou a mãe dela. Antes achava graça. Agora estou sem força para mim.”',
    facts: ['O pai saiu de casa quando Sofia tinha dez anos.', 'A mãe cresceu longe dos próprios pais.', 'Sofia recusou duas vezes ir viver para outra cidade.'],
    people: [['Mãe', 'mulher', 0, 0.6, 0], ['Cliente', 'pessoa', 0, -0.7, 0]],
    dynamic: 'amparo',
    options: [
      ['excluido', 'A mãe foi posta de parte', 'A mãe está bem presente. Veja quem está atrás de quem.'],
      ['forca', 'Recebe a força da mãe', 'Seria assim se a mãe estivesse atrás. Quem está atrás aqui?'],
      ['amparo', 'Os papéis de mãe e filha estão trocados'],
    ],
    goals: [
      ['A mãe passa para trás de Cliente', (q) => q.behind('Mãe', 'Cliente')],
      ['A avó entra e fica atrás da mãe', (q) => q.behind('Avó', 'Mãe')],
    ],
    reflect: 'A mãe também precisava de apoio. De onde o fez vir, para não voltar a cair sobre Cliente?',
  },
  {
    id: 'seguir', level: LEVELS[1], title: 'O luto da avó',
    line: 'Marta, 36 anos, está em casa mas a filha diz que ela “não está”.',
    story: '“Foi a minha avó que me criou. Morreu há três anos e eu continuo a pôr a mesa como ela punha.”',
    facts: ['Não conseguiu ir ao funeral.', 'Tem uma filha de sete anos.', 'Diz que quer viver e que o que tem é saudade.'],
    people: [['Avó', 'mulher', 0, -1, 0, 'deitado'], ['Cliente', 'pessoa', 0, 0.5, 180], ['Filha', 'menina', 1.6, 2, 90]],
    dynamic: 'seguir',
    options: [
      ['seguir', 'O olhar ficou preso a quem partiu'],
      ['triangulo', 'A filha está no meio de um casal', 'Não há um casal no campo. Siga o olhar de Cliente.'],
      ['interrompido', 'Não consegue ver a avó', 'Cliente vê bem a avó. Pergunte antes quem é que Cliente não vê.'],
    ],
    goals: [
      ['Cliente vira-se para a filha', (q) => q.sees('Cliente', 'Filha')],
      ['A filha vê Cliente, e estão perto', (q) => q.sees('Filha', 'Cliente') && q.near('Cliente', 'Filha', 1.9)],
      ['A avó mantém um lugar por perto, atrás de Cliente', (q) => q.near('Avó', 'Cliente', 2.6) && q.away('Cliente', 'Avó')],
    ],
    reflect: 'Deu tempo à despedida antes de virar Cliente para a vida? Que perguntas faria para confirmar que a pessoa está segura?',
  },
  {
    id: 'sintoma', level: LEVELS[2], title: 'A dor de costas',
    line: 'Paulo, 52 anos, tem uma dor que os exames não explicam.',
    story: '“Já fui a três médicos e continuo a ser seguido. Dizem que não encontram nada. Começou no ano em que fiz cinquenta.”',
    facts: ['O avô ficou ferido nas costas a trabalhar numa pedreira, aos cinquenta.', 'Nunca mais trabalhou, e a família tinha vergonha de o dizer.', 'Paulo é pedreiro, como ele.'],
    people: [['Cliente', 'pessoa', 0, 0.6, 0], ['Sintoma', 'pedra', 0, -0.2, 0], ['Avô', 'homem', -2.4, -2.2, 225]],
    dynamic: 'sintoma',
    options: [
      ['trabalho', 'Tem medo de ter mais êxito do que os pais', 'A história fala de trabalho, mas não de êxito. Fique com o que Paulo trouxe: a dor.'],
      ['repeticao', 'A dor vem do que aconteceu ao avô', 'É uma história que merece ser ouvida, mas o campo não diz de onde vem uma dor. Repare primeiro em como Paulo está com ela.'],
      ['sintoma', 'Paulo tem a dor atrás das costas e ainda não olhou para ela'],
    ],
    goals: [
      ['Cliente olha para o sintoma', (q) => q.sees('Cliente', 'Sintoma')],
      ['O avô deixa de estar de costas para Cliente', (q) => q.sees('Avô', 'Cliente')],
      ['O sintoma deixa de estar encostado a Cliente', (q) => q.has('Sintoma') && q.has('Cliente') && !q.near('Sintoma', 'Cliente', 1.4)],
    ],
    reflect: 'Teve vontade de explicar a dor pelo avô? Como diria a Paulo que esta imagem não mostra a causa, e que continue com o médico?',
  },
  {
    id: 'trabalho', level: LEVELS[2], title: 'A promoção recusada',
    line: 'Carla, 40 anos, recusou pela segunda vez um cargo que queria.',
    story: '“Quando me ofereceram o lugar, pensei logo nos meus pais. Disse que não antes de acabar a frase.”',
    facts: ['Os pais trabalharam desde os onze anos.', 'Foi a primeira pessoa da família a estudar.', 'Quando conta uma boa notícia em casa, baixa a voz.'],
    people: [['Pai', 'homem', -0.7, -1.5, 0], ['Mãe', 'mulher', 0.7, -1.5, 0], ['Cliente', 'pessoa', 0, 0.3, 180], ['Trabalho', 'caixa', 0, 2.4, 0]],
    dynamic: 'trabalho',
    options: [
      ['interrompido', 'Não conseguiu chegar aos pais', 'Cliente e os pais veem-se bem. O que é que Cliente tem atrás das costas?'],
      ['triangulo', 'Está presa entre o pai e a mãe', 'Os pais estão lado a lado e em paz. Veja a que é que Cliente virou as costas.'],
      ['trabalho', 'Ir mais longe do que os pais parece deslealdade'],
    ],
    goals: [
      ['Cliente vira-se para o trabalho', (q) => q.sees('Cliente', 'Trabalho')],
      ['O pai fica atrás de Cliente', (q) => q.behind('Pai', 'Cliente')],
      ['A mãe fica atrás de Cliente', (q) => q.behind('Mãe', 'Cliente')],
    ],
    reflect: 'Que frase faria a Carla sentir que os leva consigo? Experimente dizê-la em voz alta.',
  },
];

export const caseById = (id) => CASES.find((c) => c.id === id);

let serial = 0;
/** Os representantes com que o caso começa, prontos a entrar no campo. */
export const startObjects = (c) => (c?.people ?? []).map(([label, kind, x, z, deg, pose = 'pe']) => ({
  id: `caso${(++serial).toString().padStart(4, '0')}`, label, kind, x, z, pose, a: (deg * Math.PI) / 180, field: 0.5, color: KINDS[kind].color,
}));
