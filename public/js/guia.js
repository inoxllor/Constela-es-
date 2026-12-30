// Um desenho do campo em cada parte do guia.
import { thumb } from './curso-imagem.js';

const SCENES = {
  antes: [['Cliente', 'mulher', -0.9, 0, 90], ['Telefone', 'caixa', 0.9, 0, 0]],
  receber: [['Terapeuta', 'pessoa', -1, 0, 90], ['Cliente', 'mulher', 1, 0, 270]],
  pergunta: [['Cliente', 'mulher', 0, 0.8, 180], ['Questão', 'caixa', 0, -0.9, 0]],
  colocar: [['Mãe', 'mulher', -1.1, -0.7, 60], ['Pai', 'homem', 1.1, -0.7, 120], ['Cliente', 'mulher', 0, 0.9, 0]],
  mover: [['Mãe', 'mulher', -0.9, -0.7, 'Cliente'], ['Pai', 'homem', 0.9, -0.7, 'Cliente'], ['Cliente', 'mulher', 0, 0.8, 180]],
  grupo: [['A', 'mulher', -1.6, 0.3, 60], ['B', 'homem', -0.8, -0.9, 30], ['C', 'mulher', 0.8, -0.9, 330], ['D', 'homem', 1.6, 0.3, 300], ['Cliente', 'mulher', 0, 1, 180]],
  fechar: [['Mãe', 'mulher', -0.8, -0.8, 0], ['Pai', 'homem', 0.8, -0.8, 0], ['Cliente', 'mulher', 0, 0.6, 0]],
  depois: [['Cliente', 'mulher', 0, 0, 90]],
};
for (const part of document.querySelectorAll('[data-scene]')) part.prepend(thumb(SCENES[part.dataset.scene], ['Cliente']));
