import { eur, hour, legal, longDate, post, publicInfo, shortDay } from './publico.js';

const $ = (id) => document.getElementById(id);
const DAYS_SHOWN = 12;
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
let service = null;
let days = [];
let start = null;
let shown = DAYS_SHOWN;

function option(name, label, detail, checked, onpick) {
  const input = Object.assign(document.createElement('input'), { type: 'radio', name, checked });
  input.addEventListener('change', onpick);
  const l = document.createElement('label');
  const text = document.createElement('span');
  text.append(Object.assign(document.createElement('strong'), { textContent: label }));
  if (detail) text.append(Object.assign(document.createElement('span'), { textContent: detail }));
  l.append(input, text);
  return l;
}

function pickHour(ms) {
  start = ms;
  $('details').hidden = false;
}
function pickDay(day) {
  start = null;
  $('details').hidden = true;
  $('hourBox').hidden = false;
  $('hours').replaceChildren(...day.slots.map((ms) => option('hour', hour(ms), '', false, () => {
    pickHour(ms);
    const local = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(ms);
    const here = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' }).format(ms);
    $('zone').textContent = here === hour(ms) ? '' : ` No seu aparelho (${zone}): ${local}.`;
  })));
}
function showDays() {
  $('days').replaceChildren(...days.slice(0, shown).map((d) => option('day', shortDay(d.slots[0]), '', false, () => pickDay(d))));
  $('moreDays').hidden = days.length <= shown;
}
async function pickService(s) {
  service = s;
  start = null;
  shown = DAYS_SHOWN;
  $('error').textContent = '';
  $('hourBox').hidden = true;
  $('details').hidden = true;
  try { ({ days } = await post('/api/vagas', { service: s.id })); } catch (err) { $('error').textContent = err.message; return; }
  if (service !== s) return;
  $('dayBox').hidden = !days.length;
  if (!days.length) $('error').textContent = 'Não há horas livres para este tipo de sessão nos próximos dois meses.';
  showDays();
}
$('moreDays').addEventListener('click', () => { shown += DAYS_SHOWN; showDays(); });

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
    $('doneTitle').focus();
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
  $('policy').hidden = !info.policy;
  $('policy').textContent = `Cancelamento: ${info.policy}`;
  const wanted = info.services.find((s) => s.id === location.hash.slice(1)) ?? (info.services.length === 1 ? info.services[0] : null);
  $('services').replaceChildren(...info.services.map((s) => option('service', s.name, `${s.minutes} minutos · ${eur(s.cents)}`, s === wanted, () => pickService(s))));
  if (wanted) pickService(wanted);
}
