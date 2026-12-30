import { badge, keepLooking } from './avisos.js';
import { calendar } from './agenda-calendario.js';
import { holidays } from './feriados.js';
import { eur, longDate } from './publico.js';
import { mountPrivacy } from './agenda-privacidade.js';
import { reducePhoto } from './foto.js';
import { ask, hostPath, saveSession, token } from './store.js';

const $ = (id) => document.getElementById(id);
const DAYS = [[1, 'Segunda'], [2, 'Terça'], [3, 'Quarta'], [4, 'Quinta'], [5, 'Sexta'], [6, 'Sábado'], [0, 'Domingo']];
const STATES = { pedido: 'Por responder', confirmada: 'Confirmada', recusada: 'Recusada', cancelada: 'Cancelada' };
const TEXTS = ['name', 'headline', 'bio', 'contact', 'payment', 'policy', 'received', 'confirmed', 'prepare', 'follow', 'legalName', 'nif', 'address', 'notice', 'gap'];
const fullDate = (ms) => new Date(ms).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', dateStyle: 'long', timeStyle: 'short' });
let closed = [];

const leave = () => { token.clear(); location.replace('/entrar'); };
if (!token.get()) leave();

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (text, className, onclick) => el('button', { type: 'button', textContent: text, className, onclick });
const say = (text, good = false) => {
  $('message').textContent = good ? '' : text;
  $('ok').textContent = good ? text : '';
  $('ok').hidden = !good || !text;
};
async function run(fn) {
  say('');
  try { await fn(); } catch (err) {
    if (err.status === 401) return leave();
    say(err instanceof TypeError ? 'Sem ligação ao servidor. Tente de novo.' : err.message);
    $('message').scrollIntoView({ block: 'center' });
  }
}

// ---------- Marcações ----------

const act = (b, action, done) => run(async () => {
  const { mailed } = await ask('/api/agenda/acao', { id: b.id, action });
  await load();
  if (!mailed) say(`${done} O email para ${b.email} não seguiu: avise a pessoa por outro meio.`);
  else say(done, true);
});
/** Botão que só atua ao segundo toque. */
function careful(text, action) {
  const b = button(text, 'plain danger', () => {
    if (b.dataset.sure) return action();
    b.dataset.sure = '1';
    b.textContent = `${text}? Toque outra vez`;
  });
  return b;
}

function row(b) {
  const past = b.end < Date.now();
  const actions = el('div', { className: 'buttons' });
  if (b.status === 'pedido') {
    if (!past) actions.append(button('Confirmar', 'primary', () => act(b, 'confirmar', 'Confirmada. O cliente recebeu o pagamento e a ligação por email.')));
    actions.append(careful('Recusar', () => act(b, 'recusar', 'Pedido recusado. O cliente foi avisado.')));
  }
  if (b.status === 'confirmada') {
    actions.append(
      button('Entrar na sessão', 'primary', () => {
        const { id, hostKey, guestKey } = b.session;
        location.href = hostPath(saveSession(id, { hostKey, guestKey, name: b.name }));
      }),
      button('Copiar convite', 'plain', () => run(async () => {
        await navigator.clipboard.writeText(b.session.guestUrl);
        say('Convite copiado. Envie-o só a este cliente.', true);
      })),
      button(b.paid ? 'Marcar como não paga' : 'Marcar como paga', 'plain', () => act(b, b.paid ? 'naopaga' : 'paga', b.paid ? 'Marcada como não paga.' : 'Marcada como paga.')),
    );
    if (!past) actions.append(careful('Cancelar', () => act(b, 'cancelar', 'Sessão cancelada. O cliente foi avisado.')));
  }
  if (past || ['recusada', 'cancelada'].includes(b.status)) actions.append(careful('Apagar', () => act(b, 'apagar', 'Marcação apagada.')));
  const contact = [b.email, b.phone].filter(Boolean).join(' · ');
  return el('li', { className: b.status === 'pedido' && !past ? 'asks' : '' },
    el('p', { className: 'state', textContent: `${STATES[b.status]}${b.status === 'confirmada' ? (b.paid ? ', paga' : ', por pagar') : ''}` }),
    el('h3', { textContent: longDate(b.start) }),
    el('p', {}, el('strong', { textContent: b.name }), ` · ${b.service.name}, ${b.service.minutes} minutos, ${eur(b.service.cents)}`),
    el('p', { className: 'help', textContent: contact }),
    ...(b.note ? [el('p', { textContent: b.note })] : []), actions);
}

const planner = calendar($('asCalendar'), {
  slots: (from, to) => ask('/api/agenda/vagas', { from, to }), row,
  failed: (err) => run(() => { throw err; }),
});
function showView(view) {
  for (const b of $('views').children) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  $('asList').hidden = view !== 'list';
  $('asCalendar').hidden = view === 'list';
  if (view !== 'list') planner.show(view);
}
planner.onview = showView;
for (const b of $('views').children) b.addEventListener('click', () => { say(''); showView(b.dataset.view); });

let seen = '';
async function load() {
  const answer = await ask('/api/agenda');
  const { bookings, consents } = answer;
  // Sem novidades a lista fica como está, para não mudar debaixo do dedo.
  const asks = bookings.filter((b) => b.status === 'pedido' && b.end > Date.now()).length;
  badge(document.querySelector('[data-tab=bookings]'), asks);
  const now = JSON.stringify([answer, asks]);
  if (now === seen) return bookings.length;
  seen = now;
  $('consentBox').hidden = !consents.length;
  $('consents').replaceChildren(...consents.map((c) => el('li', { textContent: `${c.name}, ${fullDate(c.at)}` })));
  const order = (b) => (b.end < Date.now() || ['recusada', 'cancelada'].includes(b.status) ? 2 : b.status === 'pedido' ? 0 : 1);
  $('list').replaceChildren(...bookings.sort((a, b) => order(a) - order(b) || (order(a) === 2 ? b.start - a.start : a.start - b.start)).map(row));
  $('none').hidden = bookings.length > 0;
  planner.update(bookings);
  return bookings.length;
}

function showTab(tab) {
  $('tabs').hidden = false;
  for (const b of $('tabs').children) {
    b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    $(b.dataset.tab).hidden = b.dataset.tab !== tab;
  }
}
for (const b of $('tabs').children) b.addEventListener('click', () => { say(''); showTab(b.dataset.tab); });

// ---------- O que os clientes veem ----------

const labelled = (text, input) => el('label', {}, el('span', { textContent: text }), input);

function serviceRow(s = {}) {
  const box = el('div', { className: 'service' },
    labelled('Nome', el('input', { name: 'name', value: s.name ?? '', maxLength: 80 })),
    labelled('Minutos', el('input', { name: 'minutes', type: 'number', min: 15, max: 240, step: 5, value: s.minutes ?? 60 })),
    labelled('Preço (€)', el('input', { name: 'price', type: 'number', min: 0, max: 10000, step: 0.01, value: s.cents === undefined ? '' : s.cents / 100 })),
    labelled('Descrição (opcional)', el('input', { name: 'text', value: s.text ?? '', maxLength: 300 })),
    button('Retirar', 'plain danger', () => box.remove()));
  box.dataset.id = s.id ?? `s${Date.now().toString(36)}`;
  return box;
}
// Listas em vez do campo de horas do navegador, que em alguns aparelhos mostra AM/PM.
const TIMES = Array.from({ length: 49 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
function rangeRow([from, to] = ['10:00', '13:00']) {
  const time = (value, label) => {
    const i = el('select', {}, ...[...new Set([...TIMES, value])].sort().map((t) => el('option', { value: t, textContent: t, selected: t === value })));
    i.setAttribute('aria-label', label);
    return i;
  };
  const r = el('span', { className: 'range' }, time(from, 'Das'), ' às ', time(to, 'Até às'), button('Retirar', 'plain danger', () => r.remove()));
  return r;
}
function dayRow([day, name], ranges = []) {
  const box = el('div', { className: 'ranges' }, ...ranges.map(rangeRow));
  const row = el('div', { className: 'day' }, el('strong', { textContent: name }), box,
    button('Acrescentar', 'plain', () => { if (box.children.length < 3) box.append(rangeRow(box.children.length ? ['15:00', '18:00'] : undefined)); }));
  row.dataset.day = day;
  return row;
}
function showClosed() {
  $('closed').replaceChildren(...closed.map((d) => el('li', {},
    new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }),
    button('Reabrir', 'plain', () => { closed = closed.filter((x) => x !== d); showClosed(); }))));
}
// A foto guarda-se à parte: não mexe no que ainda está por guardar no formulário.
function showPhoto(path) {
  $('photo').hidden = $('dropPhoto').hidden = !path;
  if (path) $('photo').src = path;
  else $('photo').removeAttribute('src');
  $('pickPhoto').textContent = path ? 'Trocar foto' : 'Escolher foto';
}
async function sendPhoto(read, done) {
  const state = (text) => { $('photoState').textContent = text; $('photoState').hidden = !text; };
  $('photoError').textContent = '';
  $('pickPhoto').disabled = $('dropPhoto').disabled = true;
  state('A guardar…');
  try {
    showPhoto((await ask('/api/negocio/foto', { photo: await read() })).photo);
    state(done);
  } catch (err) {
    if (err.status === 401) return leave();
    state('');
    $('photoError').textContent = err instanceof TypeError ? 'Sem ligação ao servidor. Tente de novo.' : err.message;
  }
  $('pickPhoto').disabled = $('dropPhoto').disabled = false;
}
$('pickPhoto').addEventListener('click', () => $('photoFile').click());
$('photoFile').addEventListener('change', () => {
  const [file] = $('photoFile').files;
  if (file) sendPhoto(() => reducePhoto(file), 'Foto guardada. Os clientes veem-na quando as marcações estão abertas.').then(() => { $('photoFile').value = ''; });
});
$('dropPhoto').addEventListener('click', () => sendPhoto(() => null, 'Foto retirada.'));

/** Os feriados dos próximos doze meses, fechados até serem escolhidos. */
function showHolidays(open) {
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const [from, to] = [day(Date.now()), day(Date.now() + 365 * 24 * 60 * 60 * 1000)];
  const year = Number(from.slice(0, 4));
  $('holidays').replaceChildren(...[...holidays(year), ...holidays(year + 1)].filter(([d]) => d >= from && d < to).map(([d, name]) => {
    const when = new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return el('label', { className: 'agree' }, el('input', { type: 'checkbox', value: d, checked: open.includes(d) }), el('span', {}, el('strong', { textContent: name }), `, ${when}`));
  }));
}

function fill({ business: b, missing }) {
  for (const f of TEXTS) $(f).value = b[f];
  $('open').checked = b.open;
  $('services').replaceChildren(...(b.services.length ? b.services : [{ name: 'Sessão individual', minutes: 60, cents: 8500 }]).map(serviceRow));
  $('hours').replaceChildren(...DAYS.map((d) => dayRow(d, b.hours[d[0]])));
  closed = b.closed;
  showClosed();
  showHolidays(b.holidaysOpen);
  $('missing').hidden = !missing.length;
  $('missing').textContent = `Para abrir as marcações, falta: ${missing.join('; ')}.`;
}
$('addService').addEventListener('click', () => $('services').append(serviceRow()));
$('addClosed').addEventListener('click', () => {
  const d = $('closedDay').value;
  if (d && !closed.includes(d)) closed = [...closed, d].sort();
  $('closedDay').value = '';
  showClosed();
});
/** O que está escrito no formulário, pronto a enviar. */
function collect() {
  const value = (box, name) => box.querySelector(`[name=${name}]`).value;
  return {
    ...Object.fromEntries(TEXTS.map((f) => [f, $(f).value])), open: $('open').checked, closed,
    holidaysOpen: [...$('holidays').querySelectorAll(':checked')].map((i) => i.value),
    services: [...$('services').children].map((s) => ({
      id: s.dataset.id, name: value(s, 'name'), text: value(s, 'text'), minutes: value(s, 'minutes'), cents: Math.round(Number(value(s, 'price')) * 100),
    })),
    hours: Object.fromEntries([...$('hours').children].map((d) => [d.dataset.day,
      [...d.querySelectorAll('.range')].map((r) => [...r.querySelectorAll('select')].map((i) => i.value))])),
  };
}
let saved = '';
const changed = () => !$('settings').hidden && JSON.stringify(collect()) !== saved;
function saveState(text, wrong = false) {
  $('saveState').textContent = text;
  $('saveState').classList.toggle('wrong', wrong);
}
/** Mostra o que veio do servidor e toma-o como guardado. */
function show(settings) {
  fill(settings);
  saved = JSON.stringify(collect());
}
const review = () => { if (!$('save').disabled) saveState(changed() ? 'Tem alterações por guardar.' : ''); };
for (const type of ['input', 'change']) $('settings').addEventListener(type, review);
// Acrescentar ou retirar linhas também conta. O botão de guardar trata da sua própria mensagem.
$('settings').addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('.savebar, .photo')) review(); });
addEventListener('beforeunload', (e) => { if (saved && changed()) e.preventDefault(); });

$('settings').addEventListener('submit', async (e) => {
  e.preventDefault();
  if ($('save').disabled) return;
  const business = collect();
  const sent = JSON.stringify(business);
  $('save').disabled = true;
  saveState('A guardar…');
  say('');
  try {
    const settings = await ask('/api/negocio', { business });
    // Quem continuou a escrever enquanto se guardava não perde o que escreveu.
    if (JSON.stringify(collect()) === sent) {
      show(settings);
      planner.update();
      saveState(`Guardado. As marcações estão ${settings.business.open ? 'abertas no site' : 'fechadas'}.`);
    } else {
      saved = sent;
      saveState('Guardado. Tem alterações mais recentes por guardar.');
    }
  } catch (err) {
    if (err.status === 401) { saved = ''; leave(); return; }
    saveState(err instanceof TypeError ? 'Sem ligação ao servidor. Nada se perdeu: tente de novo.' : err.message, true);
  }
  $('save').disabled = false;
});

run(async () => {
  const count = await load();
  const settings = await ask('/api/negocio');
  show(settings);
  showPhoto(settings.photo);
  // Quem ainda não abriu as marcações começa pelas definições.
  showTab(count || !settings.missing.length ? 'bookings' : 'settings');
  await mountPrivacy(leave);
});
keepLooking(async () => { if (!$('tabs').hidden) await load(); });
