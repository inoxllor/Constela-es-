import { eur, legal, longDate, post, publicInfo, therapist } from './publico.js';
import { hourPicker, option } from './horas.js';

const $ = (id) => document.getElementById(id);
let service = null;
let start = null;

const picker = hourPicker({ dayBox: $('dayBox'), days: $('days'), more: $('moreDays'), hourBox: $('hourBox'), hours: $('hours'), zone: $('zone') }, (ms) => {
  start = ms;
  $('details').hidden = !ms;
  if (ms) $('summary').textContent = `${service.name}, ${longDate(ms)} (hora de Lisboa). ${service.minutes} minutos, ${eur(service.cents)}.`;
});
async function pickService(s) {
  service = s;
  start = null;
  $('error').textContent = '';
  picker.hide();
  $('details').hidden = true;
  let days;
  try { ({ days } = await post('/api/vagas', { service: s.id })); } catch (err) { $('error').textContent = err.message; return; }
  if (service !== s) return;
  picker.show(days);
  if (!days.length) $('error').textContent = 'Não há horas livres para este tipo de sessão nos próximos dois meses.';
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!start) return;
  $('error').textContent = '';
  $('send').disabled = true;
  try {
    const { mailed, manage } = await post('/api/marcar', {
      service: service.id, start, name: $('name').value, email: $('email').value, phone: $('phone').value, note: $('note').value, consent: $('consent').checked,
    });
    $('form').hidden = true;
    $('done').hidden = false;
    $('doneWhen').textContent = `${service.name}, ${longDate(start)} (hora de Lisboa).`;
    $('doneText').textContent = mailed
      ? 'Enviámos-lhe um email. Quando o terapeuta confirmar, recebe a forma de pagamento e a ligação para a sessão. Procure também no correio não solicitado.'
      : 'O pedido ficou registado, mas o email não seguiu. Guarde a ligação abaixo para acompanhar a resposta.';
    // Só o caminho: funciona também quando o site é aberto noutro endereço.
    const { pathname, hash } = new URL(manage, location.href);
    $('manage').href = pathname + hash;
    $('title').textContent = document.title = 'Pedido enviado';
    $('title').focus();
    scrollTo(0, 0);
  } catch (err) {
    const { status, message } = err;
    if (status === 409) await pickService(service);
    $('error').textContent = message;
  }
  $('send').disabled = false;
});

const info = await publicInfo();
legal(info);
$('closed').hidden = info.open;
$('form').hidden = !info.open;
if (info.open) {
  therapist(info);
  $('policy').hidden = !info.policy;
  $('policy').textContent = `Cancelamento: ${info.policy}`;
  const wanted = info.services.find((s) => s.id === location.hash.slice(1)) ?? (info.services.length === 1 ? info.services[0] : null);
  $('services').replaceChildren(...info.services.map((s) => option('service', s.name, `${s.minutes} minutos · ${eur(s.cents)}`, s === wanted, () => pickService(s))));
  if (wanted) pickService(wanted);
}
