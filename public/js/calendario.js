/** Ficheiro de calendário (.ics) com a sessão marcada. Uma hora nova substitui a anterior, por ter o mesmo UID. */
export function calendarFile({ id, start, service, status, url }) {
  const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const text = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  // As linhas dobram-se antes dos 75 bytes que a norma permite.
  const fold = (line) => line.match(/.{1,36}/gu).join('\r\n ');
  return `${[
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Constelacoes//Marcacoes//PT', 'BEGIN:VEVENT',
    `UID:${id}@constelacoes`, `DTSTAMP:${stamp(Date.now())}`, `SEQUENCE:${Math.floor(Date.now() / 1000) % 1e9}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(start + service.minutes * 60000)}`,
    `SUMMARY:${text(status === 'confirmada' ? 'Sessão de constelação' : 'Sessão de constelação (por confirmar)')}`,
    `STATUS:${status === 'confirmada' ? 'CONFIRMED' : 'TENTATIVE'}`,
    `DESCRIPTION:${text(`Para ver a marcação e entrar na sessão no dia: ${url}`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Sessão', 'TRIGGER:-PT30M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n')}\r\n`;
}
