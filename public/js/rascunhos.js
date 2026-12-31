import { ask, token } from './store.js';

const $ = (id) => document.getElementById(id);
const POLL_MS = 3000;
const KEY = 'constelacoes:rascunho';

const leave = () => { token.clear(); location.replace('/entrar'); };
if (!token.get()) leave();

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// O último rascunho fica também neste aparelho, porque o servidor esquece-o quando adormece.
const keep = (draft) => { try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* sem espaço: fica só no ecrã */ } };
function kept() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }

function show(draft) {
  $('draft').hidden = !draft?.texts;
  if (!draft?.texts) return;
  $('about').textContent = draft.topic;
  $('look').hidden = !draft.warnings.length;
  $('warnings').replaceChildren(...draft.warnings.map((w) => el('li', { textContent: w })));
  $('texts').replaceChildren(...draft.texts.map((part, i) => {
    const area = el('textarea', { id: `text${i}`, value: part.text, rows: Math.min(12, Math.ceil(part.text.length / 38) + part.text.split('\n').length - 1) });
    area.addEventListener('input', () => { part.text = area.value; keep(draft); });
    const copy = el('button', { type: 'button', className: 'plain', textContent: 'Copiar' });
    copy.setAttribute('aria-label', `Copiar: ${part.title}`);
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(area.value); } catch { area.select(); document.execCommand('copy'); }
      copy.textContent = 'Copiado';
      setTimeout(() => { copy.textContent = 'Copiar'; }, 2000);
    });
    return el('div', { className: 'text' }, el('header', {}, el('label', { htmlFor: area.id, textContent: part.title }), copy), area);
  }));
}

function busy(on) {
  $('go').disabled = on;
  $('state').textContent = on ? 'A escrever. Costuma demorar um a dois minutos. Pode sair desta página e voltar.' : '';
}
function fail(err) {
  if (err.status === 401) return leave();
  busy(false);
  $('message').textContent = err instanceof TypeError ? 'Sem ligação ao servidor. Tente de novo.' : err.message;
}

let misses = 0;
async function follow() {
  try {
    const now = await ask('/api/rascunho');
    misses = 0;
    if (now.busy) { busy(true); return setTimeout(follow, POLL_MS); }
    busy(false);
    if (now.error) $('message').textContent = now.error;
    else if (!now.texts) $('message').textContent = 'O servidor reiniciou antes de acabar. Peça o rascunho outra vez.';
    else { keep(now); show(now); $('draft').scrollIntoView(); }
  } catch (err) {
    // O telemóvel perde a rede ao mudar de aplicação: insiste antes de desistir.
    if (err instanceof TypeError && ++misses < 10) return setTimeout(follow, POLL_MS);
    fail(err);
  }
}

$('ask').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('message').textContent = '';
  busy(true);
  try {
    await ask('/api/rascunho/pedir', { topic: $('topic').value, format: new FormData($('ask')).get('format') });
    follow();
  } catch (err) { fail(err); }
});

if (token.get()) {
  show(kept());
  ask('/api/rascunho').then((now) => {
    if (now.busy) return follow();
    // Acabou enquanto a página estava fechada.
    if (now.texts && now.topic !== kept()?.topic) { keep(now); show(now); }
  }).catch(fail);
}
