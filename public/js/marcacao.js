import { eur, legal, longDate, post, publicInfo } from './publico.js';

const $ = (id) => document.getElementById(id);
const [id, key] = location.hash.slice(1).split('.');
const STATES = {
  pedido: 'À espera de confirmação do terapeuta. Recebe um email assim que houver resposta.',
  confirmada: 'Confirmada. A forma de pagamento e a ligação para a sessão seguiram por email.',
  recusada: 'Não foi possível aceitar esta hora. Pode escolher outra na página de marcação.',
  cancelada: 'Cancelada.',
};
let sure = false;

function show(b) {
  $('state').textContent = STATES[b.status];
  $('what').textContent = `${b.service.name}, ${b.service.minutes} minutos\n${longDate(b.start)} (hora de Lisboa)\n${eur(b.service.cents)}`;
  $('cancelBox').hidden = !b.canCancel;
}
async function run(cancel) {
  $('error').textContent = '';
  try { show(await post('/api/marcacao', { id, key, cancel })); } catch (err) {
    if (!cancel) $('state').hidden = true;
    $('error').textContent = err.message;
  }
}
$('cancel').addEventListener('click', () => {
  // O segundo toque confirma.
  if (sure) return run(true);
  sure = true;
  $('cancel').textContent = 'Cancelar mesmo? Toque outra vez';
});
publicInfo().then(legal);
run(false);
