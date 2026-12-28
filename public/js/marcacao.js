import { eur, legal, longDate, post, publicInfo, therapist } from './publico.js';
import { calendarFile } from './calendario.js';
import { hourPicker } from './horas.js';
import { download } from './store.js';

const $ = (id) => document.getElementById(id);
const [id, key] = location.hash.slice(1).split('.');
const STATES = {
  pedido: 'À espera de confirmação do terapeuta. Recebe um email assim que houver resposta.',
  confirmada: 'Confirmada. A forma de pagamento e a ligação para a sessão seguiram por email.',
  recusada: 'Não foi possível aceitar esta hora. Pode escolher outra na página de marcação.',
  cancelada: 'Cancelada.',
};
let sure = false;
let booking = null;
let start = null;

const picker = hourPicker({ dayBox: $('dayBox'), days: $('days'), more: $('moreDays'), hourBox: $('hourBox'), hours: $('hours'), zone: $('zone') }, (ms) => {
  start = ms;
  $('moveBox').hidden = !ms;
  if (ms) $('summary').textContent = `Passa de ${longDate(booking.start)} para ${longDate(ms)}.`;
});
function closeChange() {
  $('form').hidden = $('moveBox').hidden = true;
  $('change').setAttribute('aria-expanded', 'false');
}

function show(b) {
  booking = b;
  $('enterBox').hidden = !b.session;
  // Só o caminho: funciona também quando o site é aberto noutro endereço.
  if (b.session) { const { pathname, hash } = new URL(b.session, location.href); $('enter').href = pathname + hash; }
  $('manageBox').hidden = !b.canCancel;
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
$('calendar').addEventListener('click', () => download(
  new Blob([calendarFile({ ...booking, id, url: location.href })], { type: 'text/calendar' }), 'sessao.ics'));
$('change').addEventListener('click', async () => {
  if (!$('form').hidden) return closeChange();
  $('error').textContent = '';
  try {
    const { days } = await post('/api/marcacao', { id, key, days: true });
    if (!days.length) throw new Error('Não há outras horas livres nos próximos dois meses.');
    picker.show(days);
    $('form').hidden = false;
    $('change').setAttribute('aria-expanded', 'true');
  } catch (err) { $('error').textContent = err.message; }
});
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!start) return;
  $('send').disabled = true;
  $('error').textContent = '';
  try {
    show(await post('/api/marcacao', { id, key, move: start }));
    closeChange();
    $('state').scrollIntoView({ block: 'center' });
  } catch (err) {
    closeChange();
    $('error').textContent = err.message;
  }
  $('send').disabled = false;
});
$('cancel').addEventListener('click', () => {
  // O segundo toque confirma.
  if (sure) return run(true);
  sure = true;
  $('cancel').textContent = 'Cancelar mesmo? Toque outra vez';
});
publicInfo().then((info) => { legal(info); therapist(info); });
run(false);
