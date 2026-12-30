// O calendário da agenda, por semana, mês e ano. Tudo em hora de Lisboa.
const FIRST = '2026-01-01';
const DAY = 24 * 60 * 60 * 1000;
const WEEK = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
// Sem marcações nem horário, a semana mostra estas horas.
const USUAL = [9, 18];

const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Lisbon', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
/** O dia e o minuto do dia de um instante. */
export function place(ms) {
  const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}
// Os dias escrevem-se AAAA-MM-DD e contam-se em UTC, para a mudança da hora não contar.
const utc = (date) => Date.parse(`${date}T00:00:00Z`);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const plus = (date, days) => iso(utc(date) + days * DAY);
const column = (date) => (new Date(utc(date)).getUTCDay() + 6) % 7;
const monthOf = (date, step = 0) => iso(Date.UTC(date.slice(0, 4), date.slice(5, 7) - 1 + step, 1));

/** O primeiro e o último dia do que se está a ver. */
export function range(view, date) {
  if (view === 'week') { const from = plus(date, -column(date)); return [from, plus(from, 6)]; }
  if (view === 'month') return [monthOf(date), plus(monthOf(date, 1), -1)];
  return [`${date.slice(0, 4)}-01-01`, `${date.slice(0, 4)}-12-31`];
}
export const days = ([from, to]) => Array.from({ length: (utc(to) - utc(from)) / DAY + 1 }, (_, i) => plus(from, i));

const words = (options) => { const f = new Intl.DateTimeFormat('pt-PT', { timeZone: 'UTC', ...options }); return (date) => f.format(utc(date)); };
const longDay = words({ weekday: 'long', day: 'numeric', month: 'long' });
const fullDay = words({ day: 'numeric', month: 'long', year: 'numeric' });
const dayMonth = words({ day: 'numeric', month: 'long' });
const monthName = words({ month: 'long' });
const monthYear = words({ month: 'long', year: 'numeric' });
const clock = (minute) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const vagas = (n) => count(n, 'vaga', 'vagas');

export function title(view, date) {
  if (view === 'year') return date.slice(0, 4);
  if (view === 'month') return monthYear(date);
  const [from, to] = range('week', date);
  return `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : dayMonth(from)} a ${dayMonth(to)}${to.slice(0, 4) === place(Date.now()).date.slice(0, 4) ? '' : ` de ${to.slice(0, 4)}`}`;
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/**
 * @param slots pede as vagas entre dois dias
 * @param row desenha uma marcação com as suas ações, como na lista
 */
export function calendar(root, { slots, row, failed }) {
  const today = () => place(Date.now()).date;
  let view = 'week';
  let date = today();
  let picked = null;
  let bookings = new Map();
  let free = new Map();
  let known = null;
  let turn = 0;
  const cache = new Map();

  const heading = el('h3', { className: 'period' });
  heading.setAttribute('aria-live', 'polite');
  const step = (label, sign, by) => { const b = el('button', { type: 'button', className: 'plain step', textContent: sign, onclick: () => move(by) }); b.setAttribute('aria-label', label); return b; };
  const back = step('Anterior', '‹', -1);
  const now = el('button', { type: 'button', className: 'plain', textContent: 'Hoje', onclick: () => { date = today(); picked = null; draw(); } });
  const key = el('p', { className: 'key help' }, ...[['c', 'Confirmada'], ['p', 'Por responder'], ['f', 'Vaga']].map(([kind, text]) => el('span', {}, el('i', { className: kind }), text)));
  const board = el('div');
  const about = el('p', { className: 'help' });
  const detail = el('section', { className: 'picked', hidden: true });
  root.append(el('div', { className: 'turn' }, back, heading, step('Seguinte', '›', 1)), el('div', { className: 'under' }, key, now), board, about, detail);

  const on = (d) => bookings.get(d) ?? [];
  const open = (d) => free.get(d) ?? [];
  const asks = (list) => list.filter((b) => b.status === 'pedido').length;
  const kind = (b) => (b.status === 'pedido' ? 'p' : 'c');
  const mark = (node, d) => { if (d === today()) { node.classList.add('today'); node.setAttribute('aria-current', 'date'); } return node; };
  const spoken = (d) => [longDay(d), known.off[d], on(d).length && count(on(d).length, 'marcação', 'marcações'), asks(on(d)) && `${asks(on(d))} por responder`, open(d).length && vagas(open(d).length)].filter(Boolean).join(', ');

  function move(by) {
    if (view === 'week') date = plus(range('week', date)[0], 7 * by);
    else if (view === 'month') date = monthOf(date, by);
    else date = `${Number(date.slice(0, 4)) + by}-01-01`;
    const [from, to] = range(view, date);
    if (date < FIRST) date = FIRST;
    if (today() >= from && today() <= to) date = today();
    picked = null;
    draw();
  }

  /** As marcações e as vagas do dia escolhido, por baixo do calendário. */
  function pick(d, id = null, jump = true) {
    picked = { d, id };
    const list = on(d).filter((b) => !id || b.id === id);
    detail.hidden = false;
    detail.replaceChildren(el('h3', { textContent: longDay(d), tabIndex: -1 }),
      ...(list.length ? [el('ul', { className: 'bookings' }, ...list.map(row))] : [el('p', { className: 'help', textContent: 'Sem marcações neste dia.' })]),
      ...(!id && open(d).length ? [el('p', {}, el('strong', { textContent: 'Vagas: ' }), open(d).map((v) => clock(v.minute)).join(', '))] : []),
      ...(view === 'month' ? [el('button', { type: 'button', className: 'plain', textContent: 'Ver esta semana', onclick: () => { date = d; picked = null; api.onview('week'); } })] : []));
    if (jump) { detail.firstChild.focus({ preventScroll: true }); detail.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }

  function week(all) {
    const items = all.flatMap((d) => [...on(d).map((b) => [b.minute, b.minute + b.service.minutes]), ...open(d).map((v) => [v.minute, v.minute + known.minutes])]);
    const first = items.length ? Math.floor(Math.min(...items.map(([a]) => a)) / 60) : USUAL[0];
    const last = items.length ? Math.max(first + 1, Math.ceil(Math.max(...items.map(([, z]) => z)) / 60)) : USUAL[1];
    const put = (node, minute, long) => { node.style.setProperty('--at', (minute - first * 60) / 60); node.style.setProperty('--long', long / 60); return node; };
    const box = el('div', { className: 'week' }, el('span'), ...all.map((d, i) => {
      const b = mark(el('button', { type: 'button', className: 'head', onclick: () => pick(d) }, WEEK[i], el('b', { textContent: Number(d.slice(8)) })), d);
      b.setAttribute('aria-label', spoken(d));
      return b;
    }));
    const hours = el('div', { className: 'hours' }, ...Array.from({ length: last - first }, (_, i) => put(el('span', { textContent: clock((first + i) * 60) }), (first + i) * 60, 60)));
    hours.setAttribute('aria-hidden', 'true');
    box.append(hours, ...all.map((d) => el('div', { className: `lane${known.off[d] ? ' off' : ''}` },
      ...open(d).map((v) => put(el('span', { className: 'ev f', textContent: clock(v.minute) }, el('span', { className: 'sr', textContent: `, vaga, ${longDay(d)}` })), v.minute, known.minutes)),
      ...on(d).map((b) => {
        const node = put(el('button', { type: 'button', className: `ev ${kind(b)}`, onclick: () => pick(d, b.id) }, el('span', { textContent: clock(b.minute) }), el('span', { className: 'who', textContent: b.name })), b.minute, b.service.minutes);
        node.setAttribute('aria-label', `${longDay(d)}, ${clock(b.minute)}, ${b.name}, ${b.status === 'pedido' ? 'por responder' : 'confirmada'}`);
        return node;
      }))));
    box.style.setProperty('--hours', last - first);
    return box;
  }

  const gaps = (d) => Array.from({ length: column(d) }, () => el('span'));
  const letters = () => WEEK.map((w) => { const s = el('span', { className: 'letter', textContent: w }); s.setAttribute('aria-hidden', 'true'); return s; });

  function month(all) {
    return el('div', { className: 'month' }, ...letters(), ...gaps(all[0]), ...all.map((d) => {
      const why = known.off[d];
      const b = mark(el('button', { type: 'button', className: `cell${why ? ' off' : ''}`, onclick: () => pick(d) }, el('b', { textContent: Number(d.slice(8)) }),
        ...on(d).map((x) => el('span', { className: `chip ${kind(x)}` }, el('span', { textContent: clock(x.minute) }), ` ${x.name}`)),
        ...(open(d).length ? [el('small', { textContent: vagas(open(d).length) })] : ['feriado', 'fechado'].includes(why) ? [el('small', { textContent: why })] : [])), d);
      b.setAttribute('aria-label', spoken(d));
      return b;
    }));
  }

  function year(all) {
    return el('div', { className: 'year' }, ...Array.from({ length: 12 }, (_, i) => {
      const own = all.filter((d) => Number(d.slice(5, 7)) === i + 1);
      const list = own.flatMap(on);
      const left = own.reduce((n, d) => n + open(d).length, 0);
      const facts = [count(list.length, 'marcação', 'marcações'), asks(list) && `${asks(list)} por responder`, vagas(left)].filter(Boolean);
      const dots = el('span', { className: 'dots' }, ...gaps(own[0]), ...own.map((d) => mark(el('span', {
        className: asks(on(d)) ? 'p' : on(d).length ? 'c' : open(d).length ? 'f' : '', textContent: Number(d.slice(8)),
      }), d)));
      const b = el('button', { type: 'button', onclick: () => { date = today().startsWith(own[0].slice(0, 7)) ? today() : own[0]; picked = null; api.onview('month'); } },
        el('strong', { textContent: monthName(own[0]) }), dots, el('small', {}, facts[0], el('br'), facts.at(-1)));
      b.setAttribute('aria-label', `${monthName(own[0])}: ${facts.join(', ')}`);
      return b;
    }));
  }

  async function draw() {
    const mine = ++turn;
    const span = range(view, date);
    heading.textContent = title(view, date);
    back.disabled = span[0] <= FIRST;
    root.setAttribute('aria-busy', 'true');
    try {
      const at = span.join();
      if (!cache.has(at)) cache.set(at, await slots(...span));
      // Entretanto pode ter-se pedido outra semana.
      if (mine !== turn) return;
      known = cache.get(at);
    } catch (err) {
      if (mine === turn) { board.replaceChildren(); about.textContent = ''; detail.hidden = true; failed(err); }
      return;
    } finally { if (mine === turn) root.removeAttribute('aria-busy'); }
    free = Map.groupBy(known.slots.map(place), (v) => v.date);
    board.replaceChildren({ week, month, year }[view](days(span)));
    const [from, to] = span;
    const old = new Date(Date.now()); old.setUTCFullYear(old.getUTCFullYear() - 1);
    about.textContent = [
      to >= today() && known.minutes && `Vagas para sessões de ${known.minutes} minutos.`,
      to > known.until && `Os clientes só podem marcar até ${fullDay(known.until)}.`,
      from < iso(old) && 'As marcações com mais de 12 meses já foram apagadas.',
    ].filter(Boolean).join(' ');
    if (picked && picked.d >= from && picked.d <= to) pick(picked.d, picked.id, false);
    else { picked = null; detail.hidden = true; }
  }

  const api = {
    /** Muda de vista a partir do próprio calendário. */
    onview: () => {},
    show(next) {
      if (next !== view) picked = null;
      view = next;
      draw();
    },
    /** Marcações novas, ou definições mudadas: as vagas voltam a pedir-se. */
    update(list) {
      if (list) {
        const live = list.filter((b) => b.status === 'confirmada' || (b.status === 'pedido' && b.end > Date.now()));
        bookings = Map.groupBy(live.map((b) => ({ ...b, ...place(b.start) })).sort((a, b) => a.start - b.start), (b) => b.date);
      }
      cache.clear();
      if (!root.hidden) draw();
    },
  };
  return api;
}
