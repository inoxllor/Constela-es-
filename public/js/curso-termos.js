// Palavras do glossário dentro das lições: na primeira vez que aparecem, um toque mostra o que querem dizer.
import { el } from './curso-dom.js';
import TERMS from './curso-glossario.js';

// Só palavras que quem começa pode não conhecer. Formas usadas nas lições, por termo do glossário.
const FORMS = {
  Emaranhamento: 'emaranhamentos?', Genograma: 'genogramas?', Representante: 'representantes?', Fenomenologia: 'fenomenologia', Psicodrama: 'psicodrama',
  'Escultura familiar': 'esculturas? familiar(?:es)?', 'Lealdade invisível': 'lealdades? invisíve(?:l|is)', 'Movimento interrompido': 'movimentos? interrompidos?',
  'Movimentos da alma': 'movimentos da alma', 'Frase de solução': 'frases? de solução', 'Imagem de solução': 'imagem de solução', 'Imagem inicial': 'imagem inicial',
  'Inversão de papéis': 'inversão de papéis|parentificação', 'Consentimento informado': 'consentimento informado', Supervisão: 'supervisão', Substituição: 'substituição',
  Âncora: 'âncoras?', Exoneração: 'exoneração', 'Amor cego': 'amor cego', 'Sair do papel': 'sair do papel', Vínculo: 'vínculos?', Trauma: 'traumas?', Dissociação: 'dissociação', Transferência: 'transferência', Projeção: 'projeç(?:ão|ões)',
};
const LIST = Object.entries(FORMS).map(([term, form]) => {
  const entry = TERMS.find(([t]) => t === term);
  if (!entry) throw new Error(`Termo fora do glossário: ${term}`);
  return { term, text: entry[1], match: new RegExp(`(?<!\\p{L})(?:${form})(?!\\p{L})`, 'iu') };
});

/** Parte um texto em pedaços simples e termos por explicar. seen junta os que já apareceram. */
export function split(text, seen) {
  const found = LIST.filter((t) => !seen.has(t.term)).map((t) => ({ ...t, at: t.match.exec(text) })).filter((t) => t.at).sort((a, b) => a.at.index - b.at.index)[0];
  if (!found) return text ? [text] : [];
  seen.add(found.term);
  const [word] = found.at;
  return [text.slice(0, found.at.index), { word, term: found.term, text: found.text }, ...split(text.slice(found.at.index + word.length), seen)].filter(Boolean);
}

/** Explica cada termo uma vez por lição. Num navegador sem popover, o texto fica como está. */
export function explainer() {
  if (!('popover' in HTMLElement.prototype)) return undefined;
  const seen = new Set();
  return (text) => split(text, seen).flatMap((part) => {
    if (typeof part === 'string') return [part];
    const id = `termo-${[...seen].indexOf(part.term)}`;
    const box = el('span', { id, className: 'gloss-box', popover: 'auto' }, el('strong', { textContent: part.term }), part.text);
    const word = el('button', { type: 'button', className: 'gloss', textContent: part.word });
    word.setAttribute('popovertarget', id);
    return [word, box];
  });
}
