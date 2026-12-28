// Definições usadas tanto pelo servidor como pelo navegador.
export const FIELD_RADIUS = 4;
export const MAX_OBJECTS = 40;
export const MAX_LABEL = 32;

export const COLORS = ['#b5482f', '#d79b2b', '#6d9450', '#3d74a8', '#86507f', '#dc8f9a', '#efe6d3', '#3b4147'];
export const COLOR_NAMES = ['Tijolo', 'Ocre', 'Verde', 'Azul', 'Ameixa', 'Rosa', 'Linho', 'Carvão'];

export const POSES = ['pe', 'baixo', 'deitado'];

export const KINDS = {
  mulher: { name: 'Mulher', person: true, color: COLORS[0], height: 1.2 },
  homem: { name: 'Homem', person: true, color: COLORS[3], height: 1.3 },
  menina: { name: 'Menina', person: true, color: COLORS[5], height: 0.86 },
  menino: { name: 'Menino', person: true, color: COLORS[2], height: 0.9 },
  bebe: { name: 'Bebé', person: true, color: COLORS[6], height: 0.5 },
  pessoa: { name: 'Pessoa', person: true, color: COLORS[4], height: 1.24 },
  pedra: { name: 'Pedra', color: COLORS[7], height: 0.5 },
  esfera: { name: 'Esfera', color: COLORS[1], height: 0.64 },
  vela: { name: 'Vela', color: COLORS[6], height: 0.8 },
  casa: { name: 'Casa', color: COLORS[0], height: 0.86 },
  arvore: { name: 'Árvore', color: COLORS[2], height: 1.4 },
  caixa: { name: 'Caixa', color: COLORS[4], height: 0.46 },
  bandeira: { name: 'Bandeira', color: COLORS[1], height: 1.3 },
  muro: { name: 'Muro', color: COLORS[7], height: 0.62 },
  porta: { name: 'Porta', color: COLORS[3], height: 1.2 },
};

/** O cliente é sempre amarelo, como nas imagens do curso. */
export const CLIENT_COLOR = COLORS[1];

// Atalhos do painel "Colocar": nome pronto, figura correspondente e, se for preciso, outro texto para o botão ou outra cor.
export const PRESETS = [
  { title: 'Família', items: [
    ['Cliente', 'pessoa'], ['Cliente', 'mulher', 'Cliente (mulher)'], ['Cliente', 'homem', 'Cliente (homem)'], ['Mãe', 'mulher'], ['Pai', 'homem'], ['Companheira', 'mulher'], ['Companheiro', 'homem'],
    ['Filha', 'menina'], ['Filho', 'menino'], ['Irmã', 'mulher'], ['Irmão', 'homem'], ['Bebé', 'bebe'],
    ['Avó', 'mulher'], ['Avô', 'homem'], ['Antepassados', 'arvore'],
  ] },
  { title: 'Temas', items: [
    ['Sintoma', 'pedra'], ['Emoção', 'esfera'], ['Morte', 'vela'], ['Trabalho', 'caixa'], ['Dinheiro', 'esfera'],
    ['Casa', 'casa'], ['Segredo', 'caixa'], ['Vida', 'vela'],
  ] },
  { title: 'Escolhas e objetivos', items: [
    ['Objetivo', 'bandeira'], ['Obstáculo', 'muro'], ['Recurso', 'arvore'], ['Opção A', 'porta'], ['Opção B', 'porta', 'Opção B', COLORS[2]],
  ] },
];
/** Tamanho máximo de uma mensagem do chat. */
export const MAX_CHAT = 1000;
/** Versão do texto do consentimento em sessao.html. Muda sempre que esse texto mudar, para o registo dizer o que cada pessoa aceitou. */
export const CONSENT = '2026-12-28';
/** Quanto tempo se guardam marcações, consentimentos e sessões, como diz a página de privacidade. */
export const KEEP_MS = 365 * 24 * 60 * 60 * 1000;
/** Representantes e observadores, além do terapeuta e do cliente. */
export const MAX_GROUP = 10;
