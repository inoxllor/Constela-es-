// O círculo com o número de pedidos por responder, no painel e na agenda.
const LOOK_MS = 3 * 60 * 1000;
const title = document.title;

/** Põe o número ao lado do texto de um botão ou ligação, e no título do separador. */
export function badge(node, count) {
  let mark = node.querySelector('.badge');
  if (!mark) {
    mark = Object.assign(document.createElement('span'), { className: 'badge' });
    node.append(mark);
  }
  mark.hidden = !count;
  mark.replaceChildren(String(count), Object.assign(document.createElement('span'), { className: 'sr', textContent: ' por responder' }));
  document.title = count ? `(${count}) ${title}` : title;
}

/** Volta a perguntar de vez em quando, e quando a página volta a estar à vista. */
export function keepLooking(look) {
  const quietly = () => { if (document.visibilityState === 'visible') look().catch(() => {}); };
  setInterval(quietly, LOOK_MS);
  document.addEventListener('visibilitychange', quietly);
}
