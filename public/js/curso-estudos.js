// Os estudos de que o curso fala, com a referência completa. Onde se fala de um estudo, mostra-se a referência: { study: 'nome' } num texto ou numa ficha.
import { el, link } from './curso-dom.js';

export const STUDIES = {
  revisao: {
    text: 'Konkolÿ Thege, B., Petroll, C., Rivas, C. e Scholtens, S. (2021). The Effectiveness of Family Constellation Therapy in Improving Mental Health: A Systematic Review. Family Process, 60(2), 409–423. DOI: 10.1111/famp.12636',
    url: 'https://pure.rug.nl/ws/portalfiles/portal/177231226/famp.12636.pdf',
    open: 'Ler o artigo (PDF, em inglês)',
  },
  ensaio: {
    text: 'Weinhold, J., Hunger, C., Bornhäuser, A. e outros (2013). Family constellation seminars improve psychological functioning in a general population sample: results of a randomized controlled trial. Journal of Counseling Psychology, 60(4), 601–609. PubMed: 24251855',
    url: 'https://pubmed.ncbi.nlm.nih.gov/24251855/',
    open: 'Ver o resumo (PubMed, em inglês)',
  },
};

/** As perguntas que falam de um estudo. A referência aparece com a explicação, depois de responder. */
export const ASKED = { 'm10-10': 'revisao', 'm10-11': 'revisao', 'm10-12': 'revisao', 'm10-13': 'ensaio', 'm10-14': 'ensaio', 'm10-15': 'revisao' };

/** A referência de um estudo, com a ligação para o consultar. */
export const reference = (name) => {
  const { text, url, open } = STUDIES[name];
  return el('p', { className: 'help study' }, el('strong', { textContent: 'Referência: ' }), `${text}. `, Object.assign(link(url, open), { rel: 'noopener' }));
};
