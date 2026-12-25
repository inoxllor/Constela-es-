/** Ligação em tempo real ao servidor, com nova tentativa automática. */
export function connect({ hello, onMessage, onStatus, onClosed }) {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/tempo-real`;
  let ws;
  let tries = 0;
  let stopped = false;
  let timer;

  function open() {
    ws = new WebSocket(url);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', ...hello() }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'welcome') { tries = 0; onStatus(true); }
      if (m.t === 'waiting') tries = 0;
      onMessage(m);
    };
    ws.onclose = (e) => {
      if (stopped) return;
      if ([4000, 4001, 4002, 4003, 4004, 4403].includes(e.code)) {
        stopped = true;
        return onClosed(e.reason);
      }
      onStatus(false);
      timer = setTimeout(open, Math.min(8000, 500 * 2 ** tries++));
    };
  }

  // Mantém a ligação viva e o alojamento acordado, mesmo em silêncio.
  const beat = setInterval(() => send({ t: 'ping' }), 25000);
  function send(msg) {
    if (ws?.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(msg));
    return true;
  }
  open();
  return {
    send,
    stop() { stopped = true; clearInterval(beat); clearTimeout(timer); ws?.close(); },
  };
}
