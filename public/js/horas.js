// Escolher um dia e uma hora livres: usado ao marcar e ao mudar de hora.
import { day as dayName, hour, month, weekday } from './publico.js';

const DAYS_SHOWN = 12;
const DAYS_MORE = 30;
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const lisbonHour = (ms) => Number(hour(ms).slice(0, 2));
const PARTS = [['Manhã', 0, 12], ['Tarde', 12, 18], ['Noite', 18, 24]];

export function option(name, label, detail, checked, onpick) {
  const input = Object.assign(document.createElement('input'), { type: 'radio', name, checked });
  input.addEventListener('change', onpick);
  const l = document.createElement('label');
  const text = document.createElement('span');
  text.append(Object.assign(document.createElement('strong'), { textContent: label }));
  if (detail) text.append(Object.assign(document.createElement('span'), { textContent: detail }));
  l.append(input, text);
  return l;
}

/** @param onpick recebe a hora escolhida, ou null quando se muda de dia */
export function hourPicker({ dayBox, days: dayList, more, hourBox, hours, zone: zoneNote }, onpick) {
  let days = [];
  let shown = DAYS_SHOWN;

  function pickHour(ms) {
    const format = (options) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', ...options }).format(ms);
    zoneNote.textContent = format() === hour(ms) ? '' : ` No seu aparelho (${zone}): ${format({ weekday: 'long' })}.`;
    onpick(ms);
  }
  function pickDay(day) {
    onpick(null);
    zoneNote.textContent = '';
    hourBox.hidden = false;
    hours.replaceChildren(...PARTS.flatMap(([title, from, to]) => {
      const list = day.slots.filter((ms) => lisbonHour(ms) >= from && lisbonHour(ms) < to);
      if (!list.length) return [];
      const box = document.createElement('div');
      box.className = 'choices days';
      box.append(...list.map((ms) => option('hour', hour(ms), '', false, () => pickHour(ms))));
      return [Object.assign(document.createElement('h3'), { textContent: title }), box];
    }));
  }
  function render() {
    const boxes = Map.groupBy(days.slice(0, shown), (d) => month(d.slots[0]));
    const chosen = dayList.querySelector(':checked')?.value;
    dayList.replaceChildren(...[...boxes].flatMap(([name, list]) => {
      const box = document.createElement('div');
      box.className = 'choices days';
      box.append(...list.map((d) => {
        const l = option('day', weekday(d.slots[0]).replace('-feira', ''), dayName(d.slots[0]), d.date === chosen, () => pickDay(d));
        l.firstChild.value = d.date;
        return l;
      }));
      return [Object.assign(document.createElement('h3'), { textContent: name }), box];
    }));
    more.hidden = days.length <= shown;
  }
  more.addEventListener('click', () => { shown += DAYS_MORE; render(); });

  return {
    show(next) {
      days = next;
      shown = DAYS_SHOWN;
      hourBox.hidden = true;
      dayBox.hidden = !days.length;
      render();
    },
    hide() { dayBox.hidden = hourBox.hidden = true; },
  };
}
