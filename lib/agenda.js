// O que o terapeuta oferece e as horas livres. Tudo em hora de Lisboa.
import { isHoliday } from '../public/js/feriados.js';
import { cleanEmail } from './contas.js';

export const ZONE = 'Europe/Lisbon';
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const HORIZON_DAYS = 120;
const STEP_MINUTES = 30;

const text = (v, max) => (typeof v === 'string' ? v.replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').trim().slice(0, max) : '');
export const line = (v, max) => text(v, max * 2).replace(/\s+/g, ' ').slice(0, max);
const whole = (v, min, max, fallback) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.min(max, Math.max(min, Math.round(Number(v)))) : fallback);
const minutesOf = (hhmm) => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (hhmm === '24:00') return 24 * 60;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// Textos de partida dos emails. O terapeuta muda-os em /agenda, ou apaga-os para não seguirem.
const PREPARE = `Para chegar com calma:
- escolha um lugar sossegado, onde possa falar à vontade durante toda a sessão;
- experimente antes a câmara e o som, e carregue o aparelho;
- tenha água e lenços por perto, e deixe meia hora livre a seguir;
- pense numa pergunta sobre a sua vida, em poucas palavras. Não precisa de saber a resposta.

Pode parar a sessão em qualquer momento, sem dar explicações.`;
// O texto de partida anterior. Quem o tinha guardado sem o mudar passa a ter o novo.
const FOLLOW_BEFORE = `Espero que esteja bem. Nos dias a seguir a uma sessão é normal sentir cansaço, ou lembrar-se de coisas. Não precisa de fazer nada com isso, nem de tomar já decisões importantes.

Se ficou alguma pergunta, responda a este email.

Se não se sentir bem, fale com o seu médico ou ligue para o SNS 24, 808 24 24 24. A linha 1411 dá apoio psicológico, é gratuita e atende a qualquer hora. Numa emergência, ligue 112.`;
const FOLLOW = `Espero que esteja bem. Nos dias a seguir a uma sessão é normal sentir cansaço, ou lembrar-se de coisas. Não precisa de fazer nada com isso, nem de tomar já decisões importantes.

Se quiser, leve uma pergunta para cada uma das próximas semanas. Salte as que não lhe disserem nada:
- primeira: o que me ficou da sessão?
- segunda: em que momento do dia me senti mais no meu lugar?
- terceira: o que faço pelos outros que podia deixar com eles?
- quarta: que passo pequeno quero dar, e com quem posso falar dele?

Se ficou alguma dúvida, responda a este email.

Se não se sentir bem, fale com o seu médico ou ligue para o SNS 24, 808 24 24 24. A linha 1411 dá apoio psicológico, é gratuita e atende a qualquer hora. Numa emergência, ligue 112.`;

const RECEIVED = 'Ainda não está confirmada. Vai receber outro email com a confirmação, a forma de pagamento e a ligação para a sessão.';

export const EMPTY = {
  open: false, name: '', headline: '', bio: '', contact: '', legalName: '', nif: '', address: '',
  payment: '', policy: '', services: [], hours: {}, closed: [], holidaysOpen: [], notice: 24, gap: 15,
  received: RECEIVED, confirmed: '', prepare: PREPARE, follow: FOLLOW,
};

/** As definições guardadas, com o que falta. O email de acompanhamento antigo, se não foi mudado, dá lugar ao novo. */
export const withDefaults = (saved) => ({ ...EMPTY, ...saved, ...(saved?.follow === FOLLOW_BEFORE && { follow: FOLLOW }) });

const dates = (list) => [...new Set((Array.isArray(list) ? list : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(0, 200);
/** Aceita só os campos conhecidos, com limites. */
export function cleanBusiness(raw = {}) {
  const services = (Array.isArray(raw.services) ? raw.services : []).slice(0, 10).map((s, i) => ({
    id: /^[a-z0-9]{1,24}$/.test(s?.id) ? s.id : `s${i + 1}`,
    name: line(s?.name, 80), text: text(s?.text, 300),
    minutes: whole(s?.minutes, 15, 240, 60), cents: whole(s?.cents, 0, 1000000, 0),
  })).filter((s) => s.name);
  const hours = {};
  for (let day = 0; day < 7; day++) {
    const ranges = (Array.isArray(raw.hours?.[day]) ? raw.hours[day] : []).slice(0, 3)
      .filter((r) => Array.isArray(r) && minutesOf(r[0]) !== null && minutesOf(r[1]) !== null && minutesOf(r[0]) < minutesOf(r[1]))
      .map(([a, b]) => [a, b]);
    if (ranges.length) hours[day] = ranges;
  }
  return {
    open: raw.open === true,
    name: line(raw.name, 80), headline: line(raw.headline, 160), bio: text(raw.bio, 1500),
    contact: cleanEmail(raw.contact) ?? '', legalName: line(raw.legalName, 120),
    nif: /^\d{9}$/.test(String(raw.nif ?? '').replace(/\s/g, '')) ? String(raw.nif).replace(/\s/g, '') : '',
    address: line(raw.address, 200), payment: text(raw.payment, 600), policy: text(raw.policy, 600),
    // Quem pede tem sempre de saber que falta confirmar: sem texto, volta o de origem.
    received: text(raw.received, 1000) || RECEIVED, confirmed: text(raw.confirmed, 1000),
    prepare: raw.prepare === undefined ? PREPARE : text(raw.prepare, 1500), follow: raw.follow === undefined ? FOLLOW : text(raw.follow, 1500),
    services: services.filter((s, i) => services.findIndex((o) => o.id === s.id) === i),
    hours,
    closed: dates(raw.closed), holidaysOpen: dates(raw.holidaysOpen),
    notice: whole(raw.notice, 0, 336, 24), gap: whole(raw.gap, 0, 120, 15),
  };
}

/** O que falta para poder abrir as marcações ao público. */
export function missing(b) {
  return [
    [b.name, 'o seu nome'], [b.contact, 'um email de contacto'], [b.services.length, 'pelo menos um tipo de sessão'],
    [Object.keys(b.hours).length, 'o horário'], [b.payment, 'as instruções de pagamento'],
    [b.legalName, 'o nome de quem presta o serviço'], [b.policy, 'a política de cancelamento'],
  ].filter(([ok]) => !ok).map(([, what]) => what);
}

const PHOTO_MAX = 400 * 1024;
/** A foto chega do navegador já reduzida, em JPEG. Devolve os bytes, ou null se não servir. */
export function cleanPhoto(raw) {
  const found = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(typeof raw === 'string' ? raw : '');
  const bytes = found && Buffer.from(found[1], 'base64');
  return bytes && bytes.length <= PHOTO_MAX && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? bytes : null;
}

/** Só o que qualquer visitante pode ver. */
export function publicView(b, photo = null) {
  const { open, name, headline, bio, contact, legalName, nif, address, policy, services } = b;
  return open ? { open, photo, name, headline, bio, contact, legalName, nif, address, policy, services } : { open: false };
}

const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
/** A hora local de um instante, lida como se fosse UTC. */
function localAsUtc(ms) {
  const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}
/** O instante de uma data e minuto do dia em Lisboa, também nos dias de mudança da hora. */
export function instant(date, minutes) {
  const local = Date.parse(`${date}T00:00:00Z`) + minutes * MINUTE;
  const guess = local - (localAsUtc(local) - local);
  return guess - (localAsUtc(guess) - local);
}
export const dateOf = (ms) => new Date(localAsUtc(ms)).toISOString().slice(0, 10);

/** O último dia em que os clientes podem marcar. */
export const lastDay = (now) => new Date(Date.parse(`${dateOf(now)}T00:00:00Z`) + HORIZON_DAYS * DAY).toISOString().slice(0, 10);
function daysBetween(from, to) {
  const out = [];
  for (let ms = Date.parse(`${from}T00:00:00Z`); ms <= Date.parse(`${to}T00:00:00Z`); ms += DAY) out.push(new Date(ms).toISOString().slice(0, 10));
  return out;
}
/** Porque é que um dia não tem horas, ou vazio se tem. Nos feriados só há horas se o terapeuta os abrir. */
function closedFor(b, date) {
  if (b.closed.includes(date)) return 'fechado';
  if (isHoliday(date) && !b.holidaysOpen.includes(date)) return 'feriado';
  return b.hours[new Date(`${date}T00:00:00Z`).getUTCDay()] ? '' : 'sem horário';
}

/**
 * O que o calendário do terapeuta mostra entre dois dias: as sessões que ainda cabem, seguidas e
 * sem se sobreporem, e os dias sem horas. Conta com o tipo de sessão mais curto.
 */
export function openings(b, busy, now, from, to) {
  const service = b.services.toSorted((x, y) => x.minutes - y.minutes)[0];
  const off = Object.fromEntries(daysBetween(from, to).map((d) => [d, closedFor(b, d)]).filter(([, why]) => why));
  const slots = [];
  for (const day of service ? freeSlots(b, service, busy, now, from, to) : []) {
    let free = 0;
    for (const start of day.slots) {
      if (start < free) continue;
      slots.push(start);
      free = start + (service.minutes + b.gap) * MINUTE;
    }
  }
  return { slots, off, minutes: service?.minutes ?? 0, until: lastDay(now) };
}

/**
 * Horas livres para um tipo de sessão.
 * @param busy [[início, fim]] já com o intervalo entre sessões incluído
 */
export function freeSlots(b, service, busy, now, from = dateOf(now), to = lastDay(now)) {
  const out = [];
  for (const date of daysBetween(from, to)) {
    const day = new Date(`${date}T00:00:00Z`);
    if (closedFor(b, date)) continue;
    const slots = [];
    for (const [from, to] of b.hours[day.getUTCDay()] ?? []) {
      for (let m = minutesOf(from); m + service.minutes <= minutesOf(to); m += STEP_MINUTES) {
        const start = instant(date, m);
        const end = start + (service.minutes + b.gap) * MINUTE;
        if (start < now + b.notice * 60 * MINUTE || busy.some(([x, y]) => start < y && end > x)) continue;
        slots.push(start);
      }
    }
    if (slots.length) out.push({ date, slots: [...new Set(slots)].sort((x, y) => x - y) });
  }
  return out;
}

export const when = (ms) => new Intl.DateTimeFormat('pt-PT', {
  timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(ms);
export const money = (cents) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(cents / 100);
