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
export const shortDay = format({ weekday: 'short', day: 'numeric', month: 'short' });
export const hour = format({ hour: '2-digit', minute: '2-digit' });

/** Quem presta o serviço, no rodapé. */
export function legal(info) {
  const box = document.getElementById('legal');
  if (!box || !info.open) return;
  box.textContent = [info.legalName, info.nif && `NIF ${info.nif}`, info.address, info.contact].filter(Boolean).join(' · ');
}
