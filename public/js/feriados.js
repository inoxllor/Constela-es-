// Feriados nacionais de Portugal. Usado pelo servidor, para fechar o dia, e pela agenda, para o mostrar.
const FIXED = [
  ['01-01', 'Ano Novo'], ['04-25', 'Dia da Liberdade'], ['05-01', 'Dia do Trabalhador'], ['06-10', 'Dia de Portugal'],
  ['08-15', 'Assunção de Nossa Senhora'], ['10-05', 'Implantação da República'], ['11-01', 'Todos os Santos'],
  ['12-01', 'Restauração da Independência'], ['12-08', 'Imaculada Conceição'], ['12-25', 'Natal'],
];
const DAY = 24 * 60 * 60 * 1000;

/** Domingo de Páscoa, em milissegundos UTC (algoritmo gregoriano anónimo). */
function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

/** Os feriados de um ano: [['2027-01-01', 'Ano Novo'], …], por ordem. */
export function holidays(year) {
  const sunday = easter(year);
  const moving = [[-2, 'Sexta-feira Santa'], [0, 'Páscoa'], [60, 'Corpo de Deus']]
    .map(([days, name]) => [new Date(sunday + days * DAY).toISOString().slice(0, 10), name]);
  return [...FIXED.map(([d, name]) => [`${year}-${d}`, name]), ...moving].sort(([a], [b]) => a.localeCompare(b));
}
export const isHoliday = (date) => holidays(Number(date.slice(0, 4))).some(([d]) => d === date);
