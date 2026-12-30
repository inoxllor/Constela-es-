// O que as páginas públicas têm em comum: pedidos ao servidor, datas, preços e identificação.
export async function post(path, body = {}) {
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('Sem ligação ao servidor. Tente de novo.'); }
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}
export const publicInfo = () => post('/api/servicos').catch(() => ({ open: false }));

const format = (options) => {
  const f = new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', ...options });
  return (ms) => f.format(ms);
};
export const eur = (cents) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(cents / 100);
export const longDate = format({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const weekday = format({ weekday: 'long' });
export const day = format({ day: 'numeric', month: 'long' });
export const month = format({ month: 'long', year: 'numeric' });
export const hour = format({ hour: '2-digit', minute: '2-digit' });

/** Quem faz as sessões: foto, nome clínico e apresentação. */
export function therapist(info) {
  if (!info.open) return;
  const box = document.getElementById('therapist');
  const words = document.createElement('div');
  const add = (parent, tag, props) => {
    const node = Object.assign(document.createElement(tag), props);
    parent.append(node);
    return node;
  };
  add(words, 'p', { className: 'help', textContent: 'Terapeuta' });
  add(words, 'h2', { textContent: info.name });
  if (info.photo) add(box, 'img', { className: 'portrait', src: info.photo, alt: `Fotografia de ${info.name}` });
  box.append(words);
  if (info.bio) {
    if (box.dataset.bio === 'closed') {
      const more = add(words, 'details', {});
      add(more, 'summary', { textContent: 'Ver apresentação' });
      add(more, 'p', { className: 'pre', textContent: info.bio });
    } else add(words, 'p', { className: 'pre', textContent: info.bio });
  }
  box.hidden = false;
}

/** Quem presta o serviço, no rodapé. */
export function legal(info) {
  const box = document.getElementById('legal');
  if (!box || !info.open) return;
  box.textContent = [info.legalName, info.nif && `NIF ${info.nif}`, info.address, info.contact].filter(Boolean).join(' · ');
}
