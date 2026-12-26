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
};

// Atalhos do painel "Colocar": nome pronto e figura correspondente.
export const PRESETS = [
  { title: 'Família', items: [
    ['Cliente', 'pessoa'], ['Mãe', 'mulher'], ['Pai', 'homem'], ['Companheira', 'mulher'], ['Companheiro', 'homem'],
    ['Filha', 'menina'], ['Filho', 'menino'], ['Irmã', 'mulher'], ['Irmão', 'homem'], ['Bebé', 'bebe'],
    ['Avó', 'mulher'], ['Avô', 'homem'], ['Antepassados', 'arvore'],
  ] },
  { title: 'Temas', items: [
    ['Sintoma', 'pedra'], ['Emoção', 'esfera'], ['Morte', 'vela'], ['Trabalho', 'caixa'], ['Dinheiro', 'esfera'],
    ['Casa', 'casa'], ['Segredo', 'caixa'], ['Vida', 'vela'],
  ] },
];
/** Tamanho máximo de uma mensagem do chat. */
export const MAX_CHAT = 1000;
