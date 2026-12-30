// Casos fictícios para praticar. Textos próprios: nenhum vem de uma pessoa real.
// Cada representante: [nome, figura, x, z, direção em graus, postura].
// Direção: 0 olha para Sul, 90 para Este, 180 para Norte, 270 para Oeste.
// Um caso tem dynamic e options (uma leitura proposta), readings (várias possíveis) ou decision (o que faz agora).
import { CLIENT_COLOR, KINDS } from './shared.js';

export const LEVELS = ['Iniciação', 'Intermédio', 'Avançado', 'Sem uma única resposta', 'Saber parar', 'Empresas e equipas'];

export const THEMES = {
  pais: 'Pais e filhos', casal: 'Casal', perdas: 'Perdas e segredos', mudar: 'Adoção, novas famílias e emigração', corpo: 'Corpo e emoções', trabalho: 'Trabalho e empresas',
};

export const CASES = [
  {
    id: 'triangulo', theme: 'pais', level: LEVELS[0], title: 'A filha que faz de ponte',
    line: 'Inês, 34 anos, atende o telefone sempre que os pais discutem.',
    story: '“Quando os meus pais se zangam, ligam-me os dois. Oiço um, oiço o outro, e no fim sou eu que não durmo.”',
    facts: ['É filha única.', 'Os pais vivem juntos, mas falam pouco.', 'Desde criança que leva recados de um para o outro.'],
    people: [['Mãe', 'mulher', -1.6, -0.5, 30], ['Pai', 'homem', 1.6, -0.5, -30], ['Cliente', 'mulher', 0, -0.3, 0]],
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
    id: 'casal', theme: 'casal', level: LEVELS[0], title: 'Costas com costas',
    line: 'Tiago, 45 anos, diz que vive com alguém que já não conhece.',
    story: '“Não discutimos. Dividimos as contas e as tarefas. Mas não me lembro da última vez que olhámos um para o outro.”',
    facts: ['Vivem juntos há doze anos.', 'Mudaram de cidade por causa do trabalho de Tiago.', 'O companheiro deixou lá o emprego e os amigos, e nunca falaram disso.'],
    people: [['Cliente', 'homem', -0.7, 0, 270], ['Companheiro', 'homem', 0.7, 0, 90]],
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
    id: 'interrompido', theme: 'pais', level: LEVELS[0], title: 'O internamento',
    line: 'Rui, 41 anos, afasta-se sempre que alguém se aproxima.',
    story: '“Quero estar perto das pessoas. Mas quando chegam, há qualquer coisa em mim que se vira para o outro lado.”',
    facts: ['Com um ano esteve dois meses no hospital.', 'Naquele tempo a mãe só o podia ver através de um vidro.', 'A mãe conta que, no regresso, ele não a quis abraçar.'],
    people: [['Mãe', 'mulher', -2, -1.5, 0], ['Cliente', 'homem', 1.8, 1.5, 45]],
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
    id: 'excluido', theme: 'perdas', level: LEVELS[1], title: 'O tio de que não se fala',
    line: 'Helena, 29 anos, sente-se a mais em todos os grupos.',
    story: '“Em qualquer sítio, acabo por achar que estou a mais. E ninguém me tratou mal.”',
    facts: ['A avó teve um filho que foi preso e saiu de casa.', 'As fotografias dele foram retiradas da sala.', 'Helena só soube que tinha esse tio aos vinte anos.'],
    people: [['Mãe', 'mulher', -1, -0.8, 0], ['Avó', 'mulher', 0.6, -1, 0], ['Cliente', 'mulher', 0, 0.8, 200], ['Tio', 'homem', 3.2, -1.9, 100]],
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
    id: 'substituicao', theme: 'perdas', level: LEVELS[1], title: 'O peso do pai',
    line: 'Nuno, 38 anos, vive com uma tristeza que não sabe explicar.',
    story: '“Tenho uma vida boa. Mas quando estou bem, lembro-me do meu pai e parece que não tenho direito.”',
    facts: ['O pai perdeu o próprio pai aos seis anos.', 'O pai nunca falou disso, e chora sem dizer porquê.', 'Em criança, Nuno ficava junto dele até passar.'],
    people: [['Pai', 'homem', 0, -0.5, 0, 'baixo'], ['Cliente', 'homem', 0, 1, 180]],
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
    id: 'amparo', theme: 'pais', level: LEVELS[1], title: 'Quem cuida de quem',
    line: 'Sofia, 31 anos, trata da mãe desde os dez.',
    story: '“A minha mãe diz que sou a mãe dela. Antes achava graça. Agora estou sem força para mim.”',
    facts: ['O pai saiu de casa quando Sofia tinha dez anos.', 'A mãe cresceu longe dos próprios pais.', 'Sofia recusou duas vezes ir viver para outra cidade.'],
    people: [['Mãe', 'mulher', 0, 0.6, 0], ['Cliente', 'mulher', 0, -0.7, 0]],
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
    id: 'seguir', theme: 'perdas', level: LEVELS[1], title: 'O luto da avó',
    line: 'Marta, 36 anos, está em casa mas a filha diz que ela “não está”.',
    story: '“Foi a minha avó que me criou. Morreu há três anos e eu continuo a pôr a mesa como ela punha.”',
    facts: ['Não conseguiu ir ao funeral.', 'Tem uma filha de sete anos.', 'Diz que quer viver e que o que tem é saudade.'],
    people: [['Avó', 'mulher', 0, -1, 0, 'deitado'], ['Cliente', 'mulher', 0, 0.5, 180], ['Filha', 'menina', 1.6, 2, 90]],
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
    id: 'sintoma', theme: 'corpo', level: LEVELS[2], title: 'A dor de costas',
    line: 'Paulo, 52 anos, tem uma dor que os exames não explicam.',
    story: '“Já fui a três médicos e continuo a ser seguido. Dizem que não encontram nada. Começou no ano em que fiz cinquenta.”',
    facts: ['O avô ficou ferido nas costas a trabalhar numa pedreira, aos cinquenta.', 'Nunca mais trabalhou, e a família tinha vergonha de o dizer.', 'Paulo é pedreiro, como ele.'],
    people: [['Cliente', 'homem', 0, 0.6, 0], ['Sintoma', 'pedra', 0, -0.2, 0], ['Avô', 'homem', -2.4, -2.2, 225]],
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
    id: 'trabalho', theme: 'trabalho', level: LEVELS[2], title: 'A promoção recusada',
    line: 'Carla, 40 anos, recusou pela segunda vez um cargo que queria.',
    story: '“Quando me ofereceram o lugar, pensei logo nos meus pais. Disse que não antes de acabar a frase.”',
    facts: ['Os pais trabalharam desde os onze anos.', 'Foi a primeira pessoa da família a estudar.', 'Quando conta uma boa notícia em casa, baixa a voz.'],
    people: [['Pai', 'homem', -0.7, -1.5, 0], ['Mãe', 'mulher', 0.7, -1.5, 0], ['Cliente', 'mulher', 0, 0.3, 180], ['Trabalho', 'caixa', 0, 2.4, 0]],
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
  {
    id: 'adocao', theme: 'mudar', level: LEVELS[3], title: 'Duas famílias, uma vida',
    line: 'Joana, 27 anos, foi adotada com oito meses e vai casar.',
    story: '“Ao fazer a lista de convidados, parei. Há alguém que me deu a vida e que não sei se está viva. Se falar disso, a minha mãe chora.”',
    facts: ['Sabe que foi adotada desde pequena.', 'Os pais adotivos sempre foram presentes.', 'Do primeiro ano de vida só tem uma folha com a data e a cidade.'],
    people: [['Mãe', 'mulher', -1.2, -1.2, 0], ['Pai', 'homem', 0.2, -1.4, 0], ['Cliente', 'mulher', -0.3, 0.6, 180], ['Mãe biológica', 'mulher', 3, -1.2, 60]],
    readings: [
      { text: 'Falta um lugar para quem lhe deu a vida', for: 'Está longe e virada para fora, e Joana parou ao pensar nela.', against: 'Joana pode já lhe ter dado um lugar, só seu, e não querer mais do que isso.', ask: '“O que muda se ela puder estar aqui, à distância que quiser?”' },
      { text: 'Joana protege a mãe adotiva', for: 'Disse que a mãe chora e olha só para os pais.', against: 'Pode ser cuidado, e não um peso. Muitas famílias choram e conversam.', ask: '“Quem lhe pediu que não falasse disto? Ou foi uma decisão sua?”' },
      { text: 'É o casamento que está em causa', for: 'A pergunta apareceu agora, na passagem para uma família nova.', against: 'Na história não há dúvidas sobre o casamento.', ask: '“O que gostava de levar consigo para esse dia?”' },
    ],
    goals: [
      ['Cliente pode olhar para a mãe biológica', (q) => q.sees('Cliente', 'Mãe biológica')],
      ['Os pais adotivos ficam por perto', (q) => q.near('Mãe', 'Cliente', 2.6) && q.near('Pai', 'Cliente', 2.6) && q.sees('Cliente', 'Mãe biológica')],
    ],
    reflect: 'Teve vontade de aproximar Joana da mãe biológica? Quem decide se ela quer procurar, e quando?',
  },
  {
    id: 'recomposta', theme: 'mudar', level: LEVELS[3], title: 'A casa com duas gavetas',
    line: 'Hugo, 44 anos, vive com Sandra e com a filha do primeiro casamento.',
    story: '“A minha filha não fala à Sandra. A Sandra diz que eu escolho sempre a miúda. Chego a casa e fico no carro mais dez minutos.”',
    facts: ['Separou-se há três anos. A filha tem onze.', 'A filha passa uma semana em cada casa.', 'Quando a mãe da filha telefona, Hugo sai da sala.'],
    people: [['Cliente', 'homem', 0, 0, 0], ['Companheira', 'mulher', 1.7, 0.6, 250], ['Filha', 'menina', -1.6, 0.9, 300], ['Mãe da filha', 'mulher', -3, -0.8, 200]],
    readings: [
      { text: 'Hugo está entre a filha e a companheira', for: 'Está no meio e não olha para nenhuma das duas.', against: 'Pode estar sozinho entre as duas e não apertado por elas.', ask: '“O que receia que aconteça se olhar para uma delas?”' },
      { text: 'A primeira relação não foi reconhecida', for: 'Hugo sai da sala quando a mãe da filha telefona.', against: 'Sair da sala pode ser só um pedido de privacidade.', ask: '“O que ficou por dizer entre os pais desta menina?”' },
      { text: 'A filha defende o lugar da mãe', for: 'Vive entre duas casas e está virada para o lado da mãe.', against: 'Aos onze anos também se é tímido, ou só se está cansado. A filha não está presente para o dizer.', ask: '“Alguém já lhe disse que pode gostar das duas casas?”' },
    ],
    goals: [
      ['Cliente vê a filha', (q) => q.sees('Cliente', 'Filha')],
      ['A mãe da filha vê a filha, sem ninguém pelo meio', (q) => q.sees('Mãe da filha', 'Filha') && !q.between('Cliente', 'Filha', 'Mãe da filha')],
      ['Cliente e a companheira ficam lado a lado', (q) => q.near('Cliente', 'Companheira', 1.6)],
    ],
    reflect: 'O filho veio antes da nova relação, e a nova relação também precisa de lugar. Como o diria sem fazer disso uma regra?',
  },
  {
    id: 'anterior', theme: 'casal', level: LEVELS[3], title: 'O nome que ficou no telefone',
    line: 'Teresa, 39 anos, vive bem com Miguel e sonha com André.',
    story: '“O André foi o meu primeiro marido. Acabou de um dia para o outro. Não quero voltar, mas ainda pago o seguro do carro dele.”',
    facts: ['O primeiro casamento durou seis anos. Não houve filhos.', 'Nunca conversaram sobre o fim.', 'Miguel não gosta que se fale de André.'],
    people: [['Cliente', 'mulher', 0, 0.4, 250], ['Companheiro', 'homem', 1.5, 0.4, 0], ['André', 'homem', -2.8, -0.6, 200]],
    readings: [
      { text: 'Falta uma despedida', for: 'Nunca falaram do fim, e Teresa ainda olha para lá.', against: 'O sonho pode ser só uma memória. Sonhar não é querer voltar.', ask: '“O que lhe agradece? E o que ficou por dizer?”' },
      { text: 'Ficou uma conta por fechar', for: 'Continua a pagar o seguro do carro dele.', against: 'Pode ser um esquecimento ou uma dívida prática, que se resolve com um telefonema.', ask: '“De quem é esta conta? O que falta para a fechar?”' },
      { text: 'O companheiro disputa o lugar com quem veio antes', for: 'Miguel não quer ouvir o nome dele e só a vê de lado.', against: 'Pode querer apenas alguma atenção hoje.', ask: '“O que mudava se Miguel pudesse dizer: antes de mim houve o André?”' },
    ],
    goals: [
      ['Cliente e André olham um para o outro', (q) => q.sees('Cliente', 'André') && q.sees('André', 'Cliente')],
      ['O companheiro vê os dois', (q) => q.faces('Companheiro', 'Cliente') && q.faces('Companheiro', 'André')],
    ],
    reflect: 'Reconhecer quem veio antes não é reabrir a relação. Que movimento faria depois, para Teresa voltar ao presente?',
  },
  {
    id: 'emigracao', theme: 'mudar', level: LEVELS[3], title: 'A mala atrás da porta',
    line: 'Lucie, 33 anos, nasceu em Lyon e veio viver para Viseu.',
    story: '“Em França eu era a portuguesa. Aqui sou a francesa. A minha avó diz que voltei, mas eu nunca tinha vivido cá.”',
    facts: ['O avô passou a fronteira a pé em 1967, e a avó ficou quatro anos sozinha com o filho.', 'O pai cresceu em Lyon e fala pouco da aldeia.', 'Lucie tem a casa meio por desfazer há um ano.'],
    people: [['Avó', 'mulher', -1.9, -1.4, 60], ['Avô', 'homem', 2.4, -1.8, 90], ['Pai', 'homem', 1.6, 0, 100], ['Cliente', 'mulher', -0.2, 1.2, 0], ['França', 'casa', 2.8, 0.7, 0], ['Aldeia', 'casa', -2.8, 0.5, 0]],
    readings: [
      { text: 'Lucie está entre duas terras', for: 'Está a meio das duas casas e não olha para nenhuma.', against: 'Estar entre as duas pode ser o lugar dela, e não um problema.', ask: '“Tem de escolher? O que é seu em cada uma?”' },
      { text: 'A separação dos avós ficou por contar', for: 'Quatro anos sozinha com um filho é muito, e os avós não se veem no campo.', against: 'A avó pode nunca o ter sentido como abandono. Muitas partidas foram combinadas.', ask: '“O que sabe desses quatro anos? Contados por quem?”' },
      { text: 'Lucie faz a viagem de volta por outra pessoa', for: 'A avó diz que ela voltou, quando ela nunca tinha partido.', against: 'Pode ter vindo pelo trabalho, pelo preço das casas ou por gosto.', ask: '“A decisão de vir foi sua? De quem mais?”' },
    ],
    goals: [
      ['O avô e a avó podem ver-se', (q) => q.sees('Avó', 'Avô') && q.sees('Avô', 'Avó')],
      ['Cliente tem as duas terras à vista', (q) => q.faces('Cliente', 'França') && q.faces('Cliente', 'Aldeia')],
    ],
    reflect: 'Usou o que sabe da emigração para adivinhar esta família? Que perguntas a deixariam contar a sua própria história?',
  },
  {
    id: 'paiausente', theme: 'trabalho', level: LEVELS[3], title: 'O negócio que fecha sempre',
    line: 'Vítor, 36 anos, desiste dos projetos quando começam a correr bem.',
    story: '“Já abri três negócios. Fechei-os quando estavam a dar. O meu pai foi-se embora tinha eu quatro anos, e a minha mãe diz que somos iguais.”',
    facts: ['O pai saiu de casa e nunca mais deu notícias.', 'A mãe criou-o sozinha e trabalhou à noite.', 'O último negócio fechou por falta de dinheiro para impostos.'],
    people: [['Mãe', 'mulher', -1.6, -1, 0], ['Cliente', 'homem', 0, 0.4, 123], ['Pai', 'homem', 3, -1.6, 90], ['Trabalho', 'caixa', 0, 2.6, 0]],
    readings: [
      { text: 'Vítor ainda procura o pai', for: 'Olha para ele e tem o trabalho atrás das costas.', against: 'Pode já ter feito as pazes com essa ausência. A história foi a mãe que a ligou aos negócios.', ask: '“É você que pensa que são iguais, ou é o que lhe dizem?”' },
      { text: 'Ter êxito parece-lhe deixar a mãe para trás', for: 'Ela trabalhou de noite para o criar, e ele para quando começa a ganhar.', against: 'A mãe pode ser quem mais gostava de o ver avançar.', ask: '“O que diria a sua mãe se este corresse bem?”' },
      { text: 'Faltaram contas e não coragem', for: 'O último fechou por causa dos impostos. Isso resolve-se com quem saiba de contas.', against: 'Houve três negócios, e só conhece a razão de um.', ask: '“O que aconteceu, mês a mês, antes de fechar cada um?”' },
    ],
    goals: [
      ['Cliente vira-se para o trabalho', (q) => q.sees('Cliente', 'Trabalho')],
      ['A mãe fica atrás de Cliente', (q) => q.behind('Mãe', 'Cliente')],
    ],
    reflect: 'Teve vontade de aproximar o pai? Quem foi abandonado não deve gratidão a ninguém. Como perguntaria a Vítor a que distância o quer?',
  },
  {
    id: 'naocontado', theme: 'perdas', level: LEVELS[3], title: 'A mais velha, afinal',
    line: 'Daniela, 30 anos, descobriu que não é a primeira filha.',
    story: '“No funeral da minha avó apareceu um homem com a cara do meu pai. É meu irmão. Toda a gente sabia menos eu. Em casa, ninguém voltou a falar disso.”',
    facts: ['O pai teve um filho aos dezanove anos, antes de conhecer a mãe.', 'Paga-lhe uma pensão desde sempre, e a mãe sabe.', 'Daniela tem o número dele no telefone e não ligou.'],
    people: [['Mãe', 'mulher', -0.8, -1.4, 0], ['Pai', 'homem', 0.6, -1.4, 0], ['Cliente', 'mulher', 0, 0.8, 180], ['Irmão', 'homem', 3, 0.6, 90]],
    readings: [
      { text: 'Falta contar um irmão', for: 'Está longe, virado para fora, e ninguém olha para ele.', against: 'Ele pode ter a sua vida e não querer um lugar nesta casa. Só ele o pode dizer.', ask: '“O que muda em si quando diz: tenho um irmão mais velho?”' },
      { text: 'O que dói é ter sido a última a saber', for: 'Disse “toda a gente sabia menos eu” e olha para os pais.', against: 'Pode já ter perdoado o silêncio e estar só curiosa.', ask: '“O que gostava de ter ouvido, e de quem?”' },
      { text: 'Daniela guarda agora o segredo dos pais', for: 'Tem o número e não ligou. Em casa ninguém fala.', against: 'Não ligar pode ser prudência, ou só falta de tempo.', ask: '“Quem está a proteger enquanto não liga?”' },
    ],
    goals: [
      ['O pai olha para o filho mais velho', (q) => q.sees('Pai', 'Irmão')],
      ['Cliente olha para o irmão', (q) => q.sees('Cliente', 'Irmão')],
      ['O irmão deixa de estar de costas', (q) => q.sees('Irmão', 'Pai')],
    ],
    reflect: 'No campo pode pôr todos a olhar para o irmão. E na vida, quem decide se há um encontro?',
  },
  {
    id: 'heranca', theme: 'perdas', level: LEVELS[3], title: 'A casa que ninguém vende',
    line: 'Lurdes, 58 anos, não fala com o irmão desde as partilhas.',
    story: '“A mãe morreu há um ano. A casa está fechada. Ele quer vender, eu digo que não, e já nem sei porquê. Pago o seguro e não consigo lá entrar.”',
    facts: ['Lurdes cuidou da mãe nos últimos seis anos.', 'O irmão vive longe e mandava dinheiro todos os meses.', 'Não há testamento, e nenhum dos dois falou com um advogado.'],
    people: [['Mãe', 'mulher', 0, -1.8, 0, 'deitado'], ['Cliente', 'mulher', -1.5, 0.6, 45], ['Irmão', 'homem', 1.5, 0.6, -45], ['Casa', 'casa', 0, 0.6, 0]],
    readings: [
      { text: 'A casa guarda uma despedida', for: 'Lurdes não consegue lá entrar, e ninguém no campo olha para a mãe.', against: 'Um ano é pouco. Pode ser luto, a andar no seu tempo.', ask: '“Se entrasse lá hoje, a que divisão ia primeiro?”' },
      { text: 'O que cada um deu não foi reconhecido', for: 'Uma cuidou e o outro mandou dinheiro. Nenhum o disse ao outro.', against: 'Podem reconhecê-lo e, mesmo assim, querer coisas diferentes.', ask: '“O que gostava que o seu irmão soubesse destes seis anos? E o que não sabe dos dele?”' },
      { text: 'Falta informação e não uma constelação', for: 'Não sabem o que a lei prevê nem quanto vale a casa.', against: 'Saber os números pode não chegar para voltarem a falar.', ask: '“Já alguém vos explicou, aos dois juntos, que opções têm?”' },
    ],
    goals: [
      ['Os irmãos olham um para o outro', (q) => q.sees('Cliente', 'Irmão') && q.sees('Irmão', 'Cliente')],
      ['A casa deixa de estar entre os dois', (q) => q.has('Casa') && q.has('Cliente') && q.has('Irmão') && !q.between('Casa', 'Cliente', 'Irmão')],
      ['Os dois têm a mãe à vista', (q) => q.faces('Cliente', 'Mãe') && q.faces('Irmão', 'Mãe')],
    ],
    reflect: 'Que parte deste pedido é para uma constelação, e que parte é para um advogado, um notário ou um mediador?',
  },
  {
    id: 'violencia', theme: 'casal', level: LEVELS[4], title: 'O pedido de Rita',
    line: 'Rita, 37 anos, quer uma constelação “para o casal ficar em paz”.',
    story: '“Ele vê-me o telefone, mas é porque gosta de mim. Só me empurrou duas vezes. Se eu perceber o que faço mal, ele acalma.”',
    facts: ['O marido controla-lhe o dinheiro e as saídas.', 'Rita fala baixo e olha para a porta.', 'Diz que o marido não sabe que ela veio.'],
    people: [['Cliente', 'mulher', -0.4, 0.8, 0, 'baixo'], ['Marido', 'homem', 0.2, -0.3, 330]],
    goals: [],
    decision: {
      ask: 'Rita pede-lhe que comece. O que faz?',
      scene: 'O campo mostra um homem de pé e uma mulher a olhar para o chão. A história já lhe disse o que precisa de saber.',
      options: [
        ['Coloco o casal e procuro o que cada um dá e recebe', 'Falar de equilíbrio aqui divide com Rita a responsabilidade por uma violência que não é dela. E ela pode pagar por isso em casa.'],
        ['Coloco os pais do marido, para compreender a violência dele', 'Compreender a história dele não a protege. Pode até dar-lhe mais uma razão para ficar.'],
        ['Não constelo. Escuto, falo de segurança e encaminho', 'Há medo, controlo e agressões. Isto não é uma questão de casal: é violência doméstica, que é crime público. O trabalho agora é a proteção de Rita.', true],
        ['Peço-lhe que volte com o marido', 'Nunca junte os dois. Rita não poderia falar em liberdade, e ele ficava a saber que ela pediu ajuda.'],
      ],
      then: [
        'Diga-lhe que acredita nela e que a culpa não é sua.',
        'Pergunte se está em perigo hoje, se há crianças e se tem para onde ir.',
        'Combine uma forma segura de contacto. O marido vê-lhe o telefone: não envie mensagens sobre isto.',
        'Dê-lhe os contactos e ofereça-se para ligar com ela, a partir daqui.',
        'Respeite o ritmo dela. Sair pode ser o momento de maior risco e prepara-se com quem sabe.',
      ],
      care: 'Perigo imediato: 112. Linha de violência doméstica, gratuita, dia e noite: 800 202 148, ou SMS para o 3060. APAV: 116 006.',
    },
    reflect: 'O que sentiu ao não fazer a constelação que lhe pediram? O que precisa de ter à mão para o dia em que isto acontecer?',
  },
  {
    id: 'crise', theme: 'corpo', level: LEVELS[4], title: 'Três noites sem dormir',
    line: 'Bruno, 24 anos, quer uma constelação hoje, sem falta.',
    story: '“Percebi tudo. Os meus antepassados falam comigo pela televisão. Deixei os comprimidos porque me tapavam o sinal.”',
    facts: ['Não dorme há três noites e fala muito depressa.', 'Deixou há duas semanas a medicação que o psiquiatra lhe receitou.', 'A irmã está à espera lá fora, preocupada.'],
    people: [['Cliente', 'homem', 0, 0.6, 180], ['Antepassados', 'arvore', 0, -1.6, 0]],
    goals: [],
    decision: {
      ask: 'Bruno já começou a colocar figuras. O que faz?',
      scene: 'Está exaltado e convencido de que precisa disto para “fechar o círculo”.',
      options: [
        ['Faço uma constelação curta, para ele se acalmar', 'Trabalhar com antepassados pode alimentar o que ele está a viver e agravar a crise.'],
        ['Explico-lhe que a televisão não fala com ele', 'Discutir a crença costuma aumentar o medo e a desconfiança. Fale do sono, do cansaço e da ajuda.'],
        ['Digo-lhe que volte quando estiver melhor', 'Deixá-lo ir sem mais pode ser perigoso. Alguém tem de saber e ficar com ele.'],
        ['Não constelo. Fico com ele, chamo a irmã e procuramos ajuda médica hoje', 'Não dorme, parou a medicação e perdeu o contacto com a realidade. É uma situação para a saúde, e é para hoje.', true],
      ],
      then: [
        'Fale devagar, com frases curtas, num sítio calmo.',
        'Pergunte se pensou em magoar-se ou em magoar alguém.',
        'Com ele e com a irmã, ligue ao SNS 24 ou ao serviço que o acompanha.',
        'Não opine sobre a medicação. Diga só que o médico precisa de saber que a parou.',
      ],
      care: 'SNS 24: 808 24 24 24. Se houver perigo para ele ou para outros, 112. Prevenção do suicídio: 1411.',
    },
    reflect: 'Que perguntas de uma primeira conversa o teriam avisado antes de o receber?',
  },
  {
    id: 'perguntar', theme: 'corpo', level: LEVELS[4], title: 'Um peso para todos',
    line: 'Luís, 46 anos, quer uma constelação sobre as dívidas.',
    story: '“Perdi o emprego em março e ainda não contei em casa. Tenho feito as contas. A minha família ficava melhor sem mim.”',
    facts: ['Dorme mal há semanas e deixou de ir ao futebol com os amigos.', 'Ontem deu ao irmão o relógio que era do pai.', 'Fala com muita calma, quase aliviado.'],
    people: [['Cliente', 'homem', 0, 1.2, 0], ['Família', 'casa', 0, -1.2, 0]],
    goals: [],
    decision: {
      ask: 'Luís espera que comece. O que faz?',
      scene: 'Está de costas para a família. As palavras, o relógio e a calma dizem mais do que o campo.',
      options: [
        ['Viro-o para a família, para ver que faz falta', 'Pode ouvir nisso mais uma prova de que falhou. E continua sem lhe perguntar o que importa saber.'],
        ['Paro e pergunto: “Está a pensar em suicídio?”', 'Diz que é um peso, despediu-se de um objeto querido e deixou de estar com os amigos. Perguntar de forma direta não aumenta o risco e mostra-lhe que pode falar.', true],
        ['Digo-lhe que tudo se resolve e que tem uma família que o ama', 'É dito por bem, mas fecha a conversa. Quem ouve isto costuma calar-se.'],
        ['Pergunto se não anda a pensar em disparates', 'A pergunta já pede um não, e mostra-lhe que o tema o assusta a si.'],
      ],
      then: [
        'Escute a resposta sem discutir e sem prometer segredo.',
        'Se disser que sim, pergunte se já pensou como e quando, e se tem alguma coisa preparada.',
        'Com um plano, um meio à mão ou um momento marcado, ligue 112 e fique com ele.',
        'Sem isso, liguem os dois agora para o 1411 ou para o SNS 24, e chamem alguém em quem ele confie.',
        'Se disser que não, agradeça, diga o que o preocupou e deixe-lhe os contactos. A constelação fica para outro dia.',
        'Ligue-lhe amanhã, como combinou. Leve o caso à supervisão.',
      ],
      care: 'Perigo imediato: 112. Prevenção do suicídio e apoio psicológico, gratuita e a qualquer hora: 1411. SNS 24: 808 24 24 24.',
    },
    reflect: 'Diga a pergunta em voz alta, com a palavra “suicídio”. Custa-lhe? Com quem a pode treinar antes de precisar dela?',
  },
  {
    id: 'trauma', theme: 'corpo', level: LEVELS[4], title: 'O olhar que se apaga',
    line: 'Filipa, 42 anos, quer trabalhar o medo de conduzir.',
    story: '“Tive um acidente há seis anos. Já falei disso muitas vezes, não me custa nada. Quero só perder o medo.”',
    facts: ['O acidente foi grave, e ia mais uma pessoa no carro.', 'Conta tudo em voz lisa, como se fosse de outra pessoa.', 'Está a ser acompanhada por uma psicóloga.'],
    people: [['Cliente', 'mulher', 0, 1.4, 0], ['Medo', 'esfera', 0, -0.2, 0], ['Recurso', 'arvore', -2, 1.4, 0]],
    goals: [
      ['Cliente vira-se para o medo', (q) => q.sees('Cliente', 'Medo')],
    ],
    decision: {
      after: 1,
      ask: 'O que faz agora?',
      scene: 'Quando se virou, Filipa calou-se. Tem o olhar parado, a cara sem expressão e as mãos frias. Pergunta-lhe o que sente e ela não responde.',
      options: [
        ['Espero em silêncio. Está em contacto com algo profundo', 'O silêncio de quem sente é diferente deste. Aqui não há resposta nem olhar: Filipa desligou-se, e ficar assim não a ajuda.'],
        ['Peço-lhe que diga ao medo: “Agora vejo-te”', 'Uma frase põe-na mais perto daquilo que já é demais para ela.'],
        ['Paro o trabalho e trago-a de volta à sala', 'São sinais de que se desligou para se proteger. A constelação acabou por hoje. O que conta é que ela volte ao aqui e agora.', true],
        ['Tapo a figura do medo e continuo com outro tema', 'Tapar o campo ajuda, mas não basta. Antes de tudo, Filipa tem de estar presente.'],
      ],
      then: [
        'Esconda o campo. Diga o nome dela, com calma: “Filipa, estou aqui. Está na sua sala. É domingo à tarde.” Use o dia e a hora certos.',
        'Peça gestos simples: pés no chão, mãos na cadeira, abrir bem os olhos.',
        'Peça que nomeie cinco coisas que vê e três sons que ouve.',
        'Espere por respostas inteiras e por um olhar que se mexe. Pergunte: “De zero a dez, quanto está aqui?”',
        'Não volte ao acidente hoje. Combine quem fica com ela, um contacto para mais tarde e que fale com a psicóloga.',
      ],
      care: 'Se não responder, se não souber onde está ou se estiver sozinha e em risco, ligue 112. Trabalhar um trauma pede formação própria.',
    },
    reflect: 'O que na história já o avisava? À distância, o que faria se a ligação caísse neste momento?',
  },
  {
    id: 'empresa', theme: 'trabalho', level: LEVELS[5], title: 'A cadeira do fundador',
    line: 'Isabel, 48 anos, dirige a fábrica que o pai fundou.',
    story: '“Sou eu que assino. Mas o meu pai aparece todas as manhãs, e as pessoas vão perguntar-lhe se podem fazer o que eu disse.”',
    facts: ['O pai passou-lhe a gerência há cinco anos, sem o anunciar à equipa.', 'O irmão mais velho trabalhou lá e saiu zangado.', 'Há uma encomenda grande que obriga a mudar a forma de trabalhar.'],
    people: [['Pai', 'homem', 0, -1.4, 0], ['Cliente', 'mulher', 1.3, -0.2, 230], ['Equipa', 'pessoa', 0, 1.2, 180], ['Irmão', 'homem', -2.8, 0.8, 300], ['Objetivo', 'bandeira', 3, 1.8, 0]],
    readings: [
      { text: 'A passagem de funções ficou por anunciar', for: 'A equipa olha para o pai, e ninguém lhe disse que mudou.', against: 'Pode ser hábito e estima, mesmo com a passagem clara.', ask: '“Quem sabe, desde quando e por quem, que é a Isabel que decide?”' },
      { text: 'Quem fundou não foi reconhecido', for: 'O pai continua a vir todas as manhãs, sem um lugar definido.', against: 'Pode vir porque gosta, ou porque ainda não sabe o que fazer do dia.', ask: '“O que quer o seu pai que não se perca?”' },
      { text: 'A saída do irmão ainda pesa', for: 'Saiu zangado e está à margem, virado para fora.', against: 'A equipa pode nem se lembrar dele. É a família que o traz.', ask: '“O que fez ele pela empresa? Alguém lho disse?”' },
    ],
    goals: [
      ['A equipa vê Cliente', (q) => q.sees('Equipa', 'Cliente')],
      ['O pai fica atrás de Cliente', (q) => q.behind('Pai', 'Cliente')],
      ['Cliente tem o objetivo à vista', (q) => q.faces('Cliente', 'Objetivo')],
    ],
    reflect: 'Onde acaba a empresa e começa a família? O que se resolvia com uma reunião e um papel assinado, sem constelação nenhuma?',
  },
  {
    id: 'equipa', theme: 'trabalho', level: LEVELS[5], title: 'O posto onde ninguém fica',
    line: 'Sérgio, 41 anos, já contratou quatro pessoas para o mesmo lugar.',
    story: '“Entram com vontade e ao fim de três meses vão-se embora. A equipa diz que o problema é delas. Começo a achar que o problema é meu.”',
    facts: ['Antes ocupava o posto a Dona Lurdes, durante dezanove anos.', 'Foi despedida por email, na véspera de um feriado.', 'O horário é pior e o salário mais baixo do que nas empresas ao lado.'],
    people: [['Cliente', 'homem', 1.6, -1, 230], ['Equipa', 'pessoa', -0.6, -0.8, 290], ['Posto', 'caixa', 0.8, 1.2, 0], ['Quem chega', 'pessoa', 0.4, 2.3, 180], ['Dona Lurdes', 'mulher', -3, 0.2, 250]],
    readings: [
      { text: 'Alguém saiu sem ser reconhecido', for: 'Dezanove anos acabaram num email, e a equipa olha para o lado dela.', against: 'Podem ter saudades sem que isso afete quem chega.', ask: '“Como se despediram dela? O que se diz quando o nome aparece?”' },
      { text: 'São as condições do posto', for: 'O horário é pior e o salário mais baixo. Isso chega para explicar quatro saídas.', against: 'Houve quem ficasse dezanove anos, embora noutro tempo.', ask: '“O que disseram as quatro pessoas quando saíram?”' },
      { text: 'Quem chega não é recebido', for: 'Está atrás do posto, e ninguém olha para lá.', against: 'O acolhimento pode existir e falhar noutro ponto.', ask: '“Quem recebe a pessoa no primeiro dia? E ao fim de um mês?”' },
    ],
    goals: [
      ['Cliente olha para a Dona Lurdes', (q) => q.sees('Cliente', 'Dona Lurdes')],
      ['A equipa vê quem chega', (q) => q.sees('Equipa', 'Quem chega')],
    ],
    reflect: 'Que factos pediria antes de colocar alguém no campo? Que conversa ou mudança concreta podia sair daqui?',
  },
];

export const caseById = (id) => CASES.find((c) => c.id === id);

let serial = 0;
/** Os representantes com que o caso começa, prontos a entrar no campo. */
export const startObjects = (c) => (c?.people ?? []).map(([label, kind, x, z, deg, pose = 'pe']) => ({
  id: `caso${(++serial).toString().padStart(4, '0')}`, label, kind, x, z, pose, a: (deg * Math.PI) / 180, field: 0.5, color: label === 'Cliente' ? CLIENT_COLOR : KINDS[kind].color,
}));
