import { MAX_CHAT } from './shared.js';

const $ = (id) => document.getElementById(id);
const time = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' });

/** Conversa escrita, para quando o som ou o vídeo falham. */
export function createChat({ role, me = () => null, send, onToggle, onNews, onFail }) {
  const seen = new Set();
  let unread = 0;
  const input = $('chatText');
  input.maxLength = MAX_CHAT;

  function count() {
    $('chatCount').hidden = !unread;
    $('chatCount').textContent = unread;
    $('chatOpen').setAttribute('aria-label', unread ? `Abrir o chat, ${unread} por ler` : 'Abrir o chat');
  }
  function bottom() { $('chatList').scrollTop = $('chatList').scrollHeight; }

  function add(m, fresh) {
    if (seen.has(m.id)) return;
    seen.add(m.id);
    // Um casal tem o mesmo papel: só o número de cada um os distingue.
    const mine = m.from === role && (role === 'host' || m.pid === me());
    const li = document.createElement('li');
    const text = document.createElement('p');
    const small = document.createElement('small');
    li.className = mine ? 'mine' : '';
    text.textContent = m.text;
    small.textContent = `${mine ? 'Eu' : m.name}, ${time.format(m.at)}`;
    li.append(text, small);
    $('chatList').append(li);
    $('chatEmpty').hidden = true;
    bottom();
    // O painel cresce com as mensagens: o campo tem de se ajustar.
    if (!$('chat').hidden) return onToggle();
    if (mine) return;
    unread += 1;
    count();
    if (fresh) onNews(m);
  }

  function show(open) {
    if ($('chat').hidden === !open) return;
    $('chat').hidden = !open;
    $('chatOpen').setAttribute('aria-expanded', String(open));
    if (open) {
      unread = 0;
      count();
      bottom();
    }
    onToggle();
  }

  $('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    // Sem ligação, o texto fica na caixa para tentar de novo.
    if (!send(text)) return onFail();
    input.value = '';
    input.focus();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') show(false);
    // No computador, Enter envia; no telemóvel, muda de linha.
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) {
      e.preventDefault();
      $('chatForm').requestSubmit();
    }
  });
  $('chatClose').addEventListener('click', () => show(false));

  return { add, show, history: (list = []) => { for (const m of list) add(m, false); } };
}
