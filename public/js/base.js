// Base de frases e soluções. Textos próprios, escritos para esta plataforma.
// {a}, {b} e {c} são as pessoas da situação: na consulta aparecem os nomes
// genéricos de `who`; durante a sessão, os nomes que estão no campo.

export const THEMES = ['Pais e filhos', 'Casal', 'Excluídos e perdas', 'Irmãos e família alargada', 'Corpo e sintomas', 'Trabalho e dinheiro', 'Afirmações'];

// Avisos que aparecem antes do caminho e das frases.
const NEAR_PARENT = 'Antes de aproximar, pergunte se houve violência, abuso ou abandono. Se houve, não aproxime nem proponha frases de agradecimento. A pessoa escolhe a distância.';
const NEAR_COUPLE = 'Antes de os aproximar, pergunte a cada um, em separado, se há medo, controlo ou violência. Se houver, não trabalhe o casal: fale de proteção. APAV, apoio à vítima: 116 006.';
const NEAR_EXCLUDED = 'Se esta pessoa fez mal a alguém, não a aproxime. Dar lugar é reconhecer que existe, à distância que o cliente escolher.';

const [PARENTS, COUPLE, LOSS, FAMILY, BODY, WORK, AFFIRM] = THEMES;

export const SITUATIONS = [
  {
    id: 'triangulo', theme: PARENTS, law: 'Ordem', name: 'Filho entre os pais', title: '{c} está entre {a} e {b}',
    who: { a: 'Mãe', b: 'Pai', c: 'Filho' },
    sees: 'Um filho no meio do casal pode estar a segurar a relação dos pais, ou a ser chamado a tomar partido.',
    path: 'Experimente tirar {c} do meio, para um lugar de onde veja os dois, e voltar {a} e {b} um para o outro.',
    phrases: [
      ['{a}', '{c}', 'O que há entre nós é assunto de adultos. Nós tratamos disso.'],
      ['{c}', '{a} e {b}', 'Deixo convosco o que é vosso. Gosto dos dois.'],
    ],
  },
  {
    id: 'substituicao', theme: PARENTS, law: 'Ordem', name: 'Filho que carrega a dor dos pais', title: '{c} olha para a dor de {a}',
    who: { a: 'Mãe ou pai', c: 'Filho' },
    sees: 'Por amor, um filho pode tentar carregar um peso que é do pai ou da mãe.',
    path: 'Experimente pôr atrás de {a} alguém que lhe dê apoio, e afastar {c} um passo, de frente para a vida.',
    phrases: [
      ['{c}', '{a}', 'Vejo o teu peso e respeito-o. Deixo-o contigo, com amor.'],
      ['{a}', '{c}', 'Isto é meu e eu consigo com ele. Tu podes viver a tua vida.'],
    ],
  },
  {
    id: 'amparo', theme: PARENTS, law: 'Ordem', name: 'Papéis trocados entre pais e filhos', title: '{c} está atrás de {a}, como quem ampara',
    who: { a: 'Mãe ou pai', c: 'Filho' },
    sees: 'Quando o filho fica no lugar de apoio, os papéis podem estar trocados.',
    path: 'Experimente trocar: {a} atrás e {c} à frente. Se {a} precisar de apoio, coloque os pais dessa pessoa.',
    phrases: [
      ['{a}', '{c}', 'Eu vim antes e tu vieste depois. Sou eu quem te ampara.'],
      ['{c}', '{a}', 'Diante de ti, eu sou quem recebe.'],
    ],
    care: NEAR_PARENT,
  },
  {
    id: 'interrompido', theme: PARENTS, law: 'Pertença', name: 'Movimento interrompido para o pai ou a mãe', title: '{c} não consegue ver {a}',
    who: { a: 'Mãe ou pai', c: 'Filho' },
    sees: 'O movimento do filho para o pai ou para a mãe pode ter sido interrompido cedo, por uma ausência ou uma separação.',
    path: 'Experimente virar {c} devagar para {a} e aproximar aos poucos, só até onde for confortável.',
    phrases: [
      ['{c}', '{a}', 'Senti a tua falta. Agora dou um passo na tua direção.'],
      ['{a}', '{c}', 'Estou aqui. Podes vir ao teu ritmo.'],
    ],
    care: NEAR_PARENT,
  },
  {
    id: 'falta', theme: PARENTS, law: 'Pertença', name: 'Um dos pais em falta', title: 'Falta {a}?',
    who: { a: 'Mãe ou pai', c: 'Filho' },
    sees: 'Só um dos pais está no campo. Pode faltar alguém, ou esta família ter outra forma: um só pai ou mãe, duas mães, dois pais, adoção.',
    path: 'Pergunte ao cliente quem o criou e de quem nasceu. Só coloque mais alguém se fizer sentido para ele.',
    phrases: [['{c}', '{a}', 'Também venho de ti.']],
    care: NEAR_PARENT,
  },
  {
    id: 'forca', theme: PARENTS, law: 'Recurso', name: 'A força dos pais atrás', title: '{c} tem {a} nas costas',
    who: { a: 'Mãe ou pai', c: 'Filho' },
    sees: 'É uma imagem de apoio: a força vem de trás e o olhar segue em frente.',
    path: 'Dê tempo a esta imagem. Pergunte ao cliente o que sente nas costas e no peito.',
    phrases: [
      ['{c}', '{a}', 'Recebo a vida que veio através de ti e faço dela algo bom.'],
      ['{a}', '{c}', 'Vai. Eu fico aqui, atrás de ti.'],
    ],
    care: NEAR_PARENT,
  },
  {
    id: 'encontro', theme: PARENTS, law: 'Recurso', name: 'Encontro entre pais e filhos', title: '{a} e {c} olham um para o outro',
    who: { a: 'Mãe ou pai', c: 'Filho' },
    sees: 'Há encontro. Pode ser o momento de dizer o que ficou por dizer.',
    path: 'Deixe o olhar durar. Se houver espaço, aproxime-os devagar, um passo de cada vez.',
    phrases: [
      ['{c}', '{a}', 'Agradeço a vida que me deste. Tomo-a como veio.'],
      ['{a}', '{c}', 'Vejo-te. Tens um lugar no meu coração.'],
    ],
    care: NEAR_PARENT,
  },
  {
    id: 'adocao', theme: PARENTS, law: 'Ordem', name: 'Adoção',
    who: { a: 'Pais adotivos', b: 'Pais biológicos', c: 'Filho' },
    sees: 'Quem foi adotado pertence às duas famílias. Esconder ou julgar os pais biológicos costuma pesar no filho.',
    path: 'Dê lugar aos pais biológicos, um pouco atrás. Os adotivos ficam perto do filho e reconhecem quem veio antes.',
    phrases: [
      ['{a}', '{b}', 'A vida veio por vocês. Nós cuidamos dela.'],
      ['{c}', '{a}', 'Recebo o que me dão e guardo também a minha origem.'],
    ],
  },
  {
    id: 'separacao', theme: PARENTS, law: 'Pertença', name: 'Pais separados',
    who: { a: 'Mãe', b: 'Pai', c: 'Filho' },
    sees: 'O casal pode acabar, mas os dois continuam a ser pais. O filho sofre quando tem de escolher.',
    path: 'Ponha os pais a uma distância confortável e o filho num lugar de onde possa ir a cada um.',
    phrases: [
      ['{a}', '{c}', 'Quando gostas do teu pai, eu fico bem com isso.'],
      ['{b}', '{c}', 'Quando gostas da tua mãe, eu fico bem com isso.'],
      ['{c}', '{a} e {b}', 'Em mim, continuam juntos.'],
    ],
    care: NEAR_PARENT,
  },
  {
    id: 'casal', theme: COUPLE, law: 'Equilíbrio', name: 'Casal de costas', title: '{a} está de costas para {b}',
    who: { a: 'Uma pessoa do casal', b: 'A outra pessoa' },
    sees: 'O casal não se vê. Pode haver uma mágoa, uma desigualdade entre o que se dá e o que se recebe, ou alguém anterior por reconhecer.',
    path: 'Experimente pô-los lado a lado, ou de frente, à mesma altura. Pergunte para quem olha quem está de costas.',
    phrases: [
      ['{a}', '{b}', 'Agora olho para ti. És tão importante como eu.'],
      ['{b}', '{a}', 'Fico com a minha parte do que aconteceu e deixo a tua contigo.'],
    ],
    care: NEAR_COUPLE,
  },
  {
    id: 'darreceber', theme: COUPLE, law: 'Equilíbrio', name: 'Um dá muito, o outro recebe pouco',
    who: { a: 'Quem dá demais', b: 'Quem recebe' },
    sees: 'Quando um dá mais do que o outro consegue devolver, a relação deixa de ser entre iguais.',
    path: 'Ponha-os de frente, à mesma distância do centro. Procure um gesto pequeno que o outro possa retribuir.',
    phrases: [
      ['{a}', '{b}', 'Dei mais do que me pediste. Agora abro espaço para receber de ti.'],
      ['{b}', '{a}', 'Reconheço o que me deste. À minha maneira, também te dou.'],
    ],
    care: NEAR_COUPLE,
  },
  {
    id: 'anterior', theme: COUPLE, law: 'Ordem', name: 'Relações anteriores',
    who: { a: 'Pessoa atual', b: 'Quem veio antes', c: 'Quem está no meio' },
    sees: 'Uma relação anterior por reconhecer pode continuar presente na atual, por vezes através de um filho.',
    path: 'Coloque a pessoa anterior no campo, com respeito, a uma distância justa. Só depois volte ao casal atual.',
    phrases: [
      ['{c}', '{b}', 'O que vivemos teve valor. Guardo o que foi bom e sigo o meu caminho.'],
      ['{a}', '{b}', 'Vieste antes de mim. Respeito o teu lugar.'],
    ],
  },
  {
    id: 'culpa', theme: COUPLE, law: 'Equilíbrio', name: 'Culpa e reparação',
    who: { a: 'Quem magoou', b: 'Quem ficou magoado' },
    sees: 'A culpa que não se reconhece continua a pesar. Castigar-se não repara nada a quem foi magoado.',
    path: 'Ponha-os de frente. Quem magoou reconhece o que fez, sem se justificar. A outra pessoa não tem de perdoar.',
    phrases: [
      ['{a}', '{b}', 'Fiz-te mal. Assumo a minha responsabilidade e quero reparar o que for possível.'],
      ['{b}', '{a}', 'Ouvi. Deixo contigo o que é teu.'],
    ],
    care: 'Se houver violência atual, a prioridade é a segurança. Não aproxime vítima e agressor. APAV, apoio à vítima: 116 006.',
  },
  {
    id: 'excluido', theme: LOSS, law: 'Pertença', name: 'Alguém excluído', title: '{a} está longe e ninguém olha para lá',
    who: { a: 'Pessoa excluída' },
    sees: 'Pode ser alguém esquecido, julgado ou afastado da família. Outra pessoa pode estar a representá-lo sem saber.',
    path: 'Experimente virar os outros para {a} e aproximar até ter lugar no círculo.',
    phrases: [
      ['A família', '{a}', 'Também és um de nós. Tens aqui o teu lugar.'],
      ['{a}', 'todos', 'É bom que olhem para mim.'],
    ],
    care: NEAR_EXCLUDED,
  },
  {
    id: 'seguir', theme: LOSS, law: 'Pertença', name: 'Ligação a quem partiu', title: '{a} olha para {b}',
    who: { a: 'Quem ficou', b: 'Quem partiu' },
    sees: 'Pode haver uma ligação profunda a alguém que partiu, ou um luto que ainda pede lugar.',
    path: 'Dê a {b} um lugar digno e tempo. Depois, vire {a} devagar para a vida e para quem está presente.',
    phrases: [
      ['{a}', '{b}', 'Vejo-te e tens um lugar em mim. Eu fico, e faço algo bom com o meu tempo.'],
      ['{b}', '{a}', 'Fico em paz quando vives a tua vida.'],
    ],
    care: 'Se o cliente falar em querer morrer, pare a constelação e fique com a pessoa. Em Portugal: 1411, linha de prevenção do suicídio, gratuita e a qualquer hora, ou 112 numa emergência.',
  },
  {
    id: 'chao', theme: LOSS, law: 'Pertença', name: 'Olhar para o chão', title: '{a} olha para o chão',
    who: { a: 'Quem olha para o chão' },
    sees: 'Costuma apontar para alguém que já partiu, ou para algo que se perdeu.',
    path: 'Pergunte quem falta. Experimente colocar essa pessoa, deitada, à frente de {a}.',
    phrases: [['{a}', 'quem falta', 'Agora vejo-te. Fazes parte de nós.']],
  },
  {
    id: 'fora', theme: LOSS, law: 'Pertença', name: 'Olhar para fora do campo', title: '{a} olha para fora do campo',
    who: { a: 'Quem olha para fora' },
    sees: 'O olhar procura alguém ou alguma coisa que ainda não está representada.',
    path: 'Pergunte para quem olha. Coloque um representante à frente de {a} e veja o que muda.',
    phrases: [['{a}', 'quem falta', 'Procuro-te. Agora há lugar para ti.']],
  },
  {
    id: 'gravidez', theme: LOSS, law: 'Pertença', name: 'Perda na gravidez',
    who: { a: 'Mãe ou pai', b: 'Bebé que não nasceu' },
    sees: 'Uma perda de que não se fala pode continuar a pedir lugar, seja qual for a forma como aconteceu.',
    path: 'Coloque um representante pequeno junto dos pais e dê tempo ao olhar. Não procure culpados.',
    phrases: [
      ['{a}', '{b}', 'Fizeste parte de nós. Tens um lugar no meu coração.'],
      ['{a}', 'a outra pessoa do casal', 'Esta dor é dos dois. Podemos olhar juntos.'],
    ],
  },
  {
    id: 'segredo', theme: LOSS, law: 'Ordem', name: 'Segredo na família', title: 'Há um segredo no campo',
    who: { a: 'Cliente' },
    sees: 'Nem tudo precisa de ser revelado. Basta reconhecer que existe e a quem pertence.',
    path: 'Coloque o segredo junto de quem o guarda e afaste-o dos mais novos.',
    phrases: [['{a}', 'quem guarda o segredo', 'Respeito o que não sei. Fica com quem pertence.']],
  },
  {
    id: 'irmaos', theme: FAMILY, law: 'Ordem', name: 'Lugar entre irmãos',
    who: { a: 'Irmão mais velho', b: 'Irmão mais novo' },
    sees: 'Quem nasceu primeiro vem primeiro. Quando um irmão não é contado, a ordem dos outros confunde-se.',
    path: 'Alinhe os irmãos por idade e inclua os que morreram ou não nasceram. Pergunte se cada um sente o seu lugar.',
    phrases: [
      ['{b}', '{a}', 'Chegaste antes de mim. Eu venho a seguir.'],
      ['{a}', '{b}', 'Tens o teu lugar ao meu lado.'],
    ],
  },
  {
    id: 'naocontado', theme: FAMILY, law: 'Pertença', name: 'Irmão de quem não se fala',
    who: { a: 'Cliente', b: 'Irmão não contado', c: 'Mãe ou pai' },
    sees: 'Um irmão que morreu, que foi entregue ou que nasceu de outra relação também conta. Quem se julgava o primeiro pode ser o segundo.',
    path: 'Pergunte o que se sabe dele e quem o pode contar. Coloque {b} junto dos irmãos, pela idade. Se for vivo, o campo não decide se há um encontro.',
    phrases: [
      ['{a}', '{b}', 'Contámos mal. Tu vieste primeiro e eu venho a seguir.'],
      ['{c}', '{a} e {b}', 'Os dois são meus filhos.'],
    ],
  },
  {
    id: 'heranca', theme: FAMILY, law: 'Equilíbrio', name: 'Herança entre irmãos', title: '{c} entre {a} e {b}',
    who: { a: 'Cliente', b: 'Irmão ou irmã', c: 'Herança' },
    sees: 'Numa partilha discute-se o valor das coisas e, por vezes, o que cada um deu ou sente que não recebeu.',
    path: 'Tire {c} do meio e ponha-os de frente. Dê um lugar a quem morreu. Pergunte o que cada um fez pela família e nunca foi dito.',
    phrases: [
      ['{a}', '{b}', 'Somos os dois filhos. Vejo o que tu deste e quero que vejas o que eu dei.'],
      ['{a}', 'quem deixou a herança', 'Recebo isto como um presente teu. Não mede o que gostaste de mim.'],
    ],
    care: 'Partilhas, dívidas e testamentos tratam-se com um advogado, um notário ou um mediador. A constelação não diz quem tem razão.',
  },
  {
    id: 'repeticao', theme: FAMILY, law: 'Pertença', name: 'Repetir o destino de alguém',
    who: { a: 'Cliente', b: 'Familiar com um destino difícil' },
    sees: 'Por lealdade, alguém pode repetir uma história antiga: um fracasso, uma solidão, um silêncio.',
    path: 'Ponha-os de frente, para que se vejam como duas pessoas. Depois afaste-os um passo.',
    phrases: [
      ['{a}', '{b}', 'Respeito a tua história. Eu sou outra pessoa e faço a minha.'],
      ['{b}', '{a}', 'Tens a minha bênção para ires mais longe.'],
    ],
  },
  {
    id: 'identificacao', theme: FAMILY, law: 'Pertença', name: 'Sentimentos que parecem de outra pessoa',
    who: { a: 'Cliente', b: 'Quem pode ter sido esquecido' },
    sees: 'Uma emoção que não se explica pela própria vida pode estar a lembrar alguém da família.',
    path: 'Pergunte a quem poderia pertencer o que sente. Coloque essa pessoa e veja se o corpo alivia.',
    phrases: [
      ['{a}', '{b}', 'Talvez isto seja teu. Vejo-te, e já não preciso de o carregar.'],
      ['{b}', '{a}', 'Basta que te lembres de mim.'],
    ],
  },
  {
    id: 'migracao', theme: FAMILY, law: 'Pertença', name: 'Quem deixou a terra',
    who: { a: 'Quem partiu ou descende de quem partiu', b: 'A terra de origem' },
    sees: 'Deixar um país ou uma terra pode ficar como uma perda por reconhecer, durante gerações.',
    path: 'Coloque a terra de origem com uma casa e a terra atual com outra. Deixe olhar para as duas.',
    phrases: [['{a}', '{b}', 'Levo-te comigo. E agora também pertenço aqui.']],
  },
  {
    id: 'sintoma', theme: BODY, law: 'Pertença', name: 'Olhar para um sintoma', title: 'Que relação há entre {a} e {b}?',
    who: { a: 'Cliente', b: 'Sintoma' },
    sees: 'A imagem mostra a relação de {a} com {b}. Não mostra de onde vem.',
    path: 'Deixe {a} escolher a distância e pergunte: “O que muda quando olha para aqui?” Se aparecer um familiar, trate-o como tema próprio, não como explicação.',
    phrases: [['{a}', '{b}', 'Agora olho para ti, sem te exigir uma explicação.']],
    care: 'Pergunte se a pessoa está a ser acompanhada por um médico. Esta leitura não substitui diagnóstico nem tratamento.',
  },
  {
    id: 'vicio', theme: BODY, law: 'Pertença', name: 'Dependências',
    who: { a: 'Cliente', b: 'Quem ou o que falta' },
    sees: 'A dependência pode tapar uma falta, muitas vezes a de alguém que não pôde estar presente ou foi desvalorizado.',
    path: 'Coloque a dependência e, atrás dela, quem poderá faltar. Veja para onde vai o olhar do cliente.',
    phrases: [['{a}', '{b}', 'É de ti que sinto falta. Agora posso dizê-lo.']],
    care: 'As dependências pedem também acompanhamento especializado.',
  },
  {
    id: 'trabalho', theme: WORK, law: 'Equilíbrio', name: 'Bloqueio no trabalho',
    who: { a: 'Cliente', b: 'Trabalho' },
    sees: 'Ir mais longe do que os pais pode ser sentido como deslealdade.',
    path: 'Ponha os pais atrás do cliente e o trabalho à frente. Pergunte se sente permissão para avançar.',
    phrases: [
      ['{a}', 'os pais', 'Com o que me deram, vou um pouco mais longe. Levo-vos comigo.'],
      ['{a}', '{b}', 'Estou ao serviço e aceito o que volta para mim.'],
    ],
  },
  {
    id: 'paiausente', theme: WORK, law: 'Pertença', name: 'Pai ou mãe ausente e o trabalho',
    who: { a: 'Cliente', b: 'Pai ou mãe que não esteve', c: 'Trabalho' },
    sees: 'Há quem sinta que não pode ir longe sem o olhar de quem faltou. Pode também haver razões práticas: confirme-as primeiro.',
    path: 'Ponha atrás de {a} quem esteve presente. {b} fica à distância que {a} escolher, ou fora do campo. Depois vire {a} para {c}.',
    phrases: [
      ['{a}', '{b}', 'Fizeste-me falta. Não preciso de falhar para ser teu filho.'],
      ['{a}', 'quem o criou', 'Estiveste cá. Com isso vou em frente.'],
      ['{a}', '{c}', 'Agora olho para ti.'],
    ],
    care: 'Não peça gratidão a quem foi abandonado ou maltratado, e não aproxime sem a pessoa querer.',
  },
  {
    id: 'dinheiro', theme: WORK, law: 'Equilíbrio', name: 'Dinheiro, dívidas e heranças',
    who: { a: 'Cliente', b: 'Dinheiro' },
    sees: 'Dívidas e ganhos difíceis de aceitar podem lembrar alguém que perdeu, ou que foi prejudicado.',
    path: 'Coloque o dinheiro e quem poderá ter ficado sem ele. Reconheça primeiro essa pessoa.',
    phrases: [
      ['{a}', 'quem foi prejudicado', 'Vejo o que perdeste. Não o esqueço.'],
      ['{a}', '{b}', 'Podes ficar comigo. Uso-te com respeito.'],
    ],
  },
  {
    id: 'objetivo', theme: WORK, law: 'Recurso', name: 'Um objetivo e o que o tapa', title: 'O que há entre {a} e {b}?',
    who: { a: 'Cliente', b: 'Objetivo' },
    sees: 'Um objetivo no campo mostra a que distância está, para onde se olha e o que fica pelo meio.',
    path: 'Pergunte primeiro se {b} é mesmo de {a}. Depois experimente olhar para o obstáculo antes de o contornar, e pôr um recurso atrás de {a}.',
    phrases: [
      ['{a}', '{b}', 'Vejo-te. Ainda não sei o caminho todo, mas sei o primeiro passo.'],
      ['{a}', 'Obstáculo', 'Estás aí por alguma razão. O que é que proteges?'],
    ],
  },
  {
    id: 'escolha', theme: WORK, law: 'Recurso', name: 'Escolher entre duas opções', title: '{a} entre {b} e {c}',
    who: { a: 'Cliente', b: 'Opção A', c: 'Opção B' },
    sees: 'Duas opções no campo ajudam a sentir a diferença entre elas. Não dizem qual está certa.',
    path: 'Leve {a} para junto de {b} e depois de {c}, com tempo em cada lugar. Pergunte também pelo que se perde em cada uma, e se existe uma terceira.',
    care: 'O campo não decide por ninguém. Numa escolha de saúde, dinheiro ou justiça, a pessoa precisa também de informação de quem sabe do assunto.',
    phrases: [
      ['{a}', '{b}', 'Se te escolher, deixo a outra. E isso também custa.'],
      ['{a}', '', 'Posso escolher hoje com o que sei hoje.'],
    ],
  },
  {
    id: 'afirmacoes', theme: AFFIRM, law: 'Recurso', name: 'Frases de afirmação',
    who: {},
    sees: 'Para abrir, para uma pausa ou para fechar.',
    path: '',
    phrases: [
      'Venho de longe e tenho um lugar.',
      'A minha família é a minha origem. O meu caminho é meu.',
      'O que não é meu, devolvo com respeito.',
      'Olho para o que foi e escolho o que faço a seguir.',
      'Há força atrás de mim e espaço à minha frente.',
      'Posso receber sem ter de pagar.',
      'Digo sim à vida tal como chegou até mim.',
      'Cada pessoa da minha família tem um lugar. Eu também.',
      'Posso ser feliz sem deixar de pertencer.',
      'Dou um passo de cada vez, e chega.',
    ].map((text) => ['', '', text]),
  },
];

const byId = new Map(SITUATIONS.map((s) => [s.id, s]));
export const situation = (id) => byId.get(id);

/** Preenche uma situação com os nomes do campo, ou com os genéricos. */
export function fill(id, names = {}) {
  const s = byId.get(id);
  const who = { ...s.who, ...names };
  const put = (text) => text.replace(/\{(\w)\}/g, (_, k) => who[k]);
  return {
    id, theme: s.theme, law: s.law, title: put(s.title && Object.keys(names).length ? s.title : s.name),
    sees: put(s.sees), path: put(s.path), care: s.care ?? '',
    phrases: s.phrases.map(([from, to, text]) => ({ from: put(from), to: put(to), text })),
  };
}

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Procura em todos os textos, incluindo as frases do terapeuta. */
export function search(query = '', theme = '', own = []) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return SITUATIONS.filter((s) => !theme || s.theme === theme)
    .map((s) => ({ ...fill(s.id), own: own.filter((p) => p.situation === s.id) }))
    .filter((s) => {
      const text = plain([s.title, s.theme, s.law, s.sees, s.path, ...[...s.phrases, ...s.own].map((p) => `${p.from} ${p.to} ${p.text}`)].join(' '));
      return words.every((w) => text.includes(w));
    });
}

/** Aceita só frases bem formadas, venham do formulário ou de um ficheiro. */
export function cleanPhrase(raw) {
  const str = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
  const text = str(raw?.text, 300);
  if (!text) return null;
  return {
    id: /^[a-z0-9]{6,24}$/.test(raw.id) ? raw.id : Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join(''),
    situation: byId.has(raw.situation) ? raw.situation : 'afirmacoes',
    from: str(raw.from, 40), to: str(raw.to, 40), text,
  };
}
