const PING_MS = 4000;
// Sem resposta durante este tempo, a rede caiu, mesmo que o navegador ainda não o saiba.
const SILENCE_MS = 9000;
const FINAL = [4000, 4001, 4002, 4003, 4004, 4005, 4006, 4403];

/** Ligação em tempo real ao servidor, com nova tentativa automática. */
export function connect({ hello, onMessage, onStatus, onClosed }) {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/tempo-real`;
  let ws;
  let tries = 0;
  let stopped = false;
  let timer;
  /** Desde quando se espera por um sinal do servidor, ou null. */
  let askedAt = null;

  function open() {
    clearTimeout(timer);
    const mine = new WebSocket(url);
    ws = mine;
    askedAt = Date.now();
    mine.onopen = () => { askedAt = null; mine.send(JSON.stringify({ t: 'hello', ...hello() })); };
    mine.onmessage = (e) => {
      askedAt = null;
      const m = JSON.parse(e.data);
      if (m.t === 'pong') return;
      if (m.t === 'welcome') { tries = 0; onStatus(true); }
      if (m.t === 'waiting') tries = 0;
      onMessage(m);
    };
    mine.onclose = (e) => {
      if (stopped || ws !== mine) return;
      if (FINAL.includes(e.code)) {
        stopped = true;
        return onClosed(e.reason);
      }
      lost();
    };
  }

  /** Larga a ligação atual, sem esperar que o navegador a dê por fechada, e volta a tentar. */
  function lost(delay = Math.min(8000, 500 * 2 ** tries++)) {
    const old = ws;
    ws = null;
    askedAt = null;
    old?.close();
    onStatus(false);
    clearTimeout(timer);
    timer = setTimeout(open, delay);
  }

  // Mantém a ligação viva e o alojamento acordado, mesmo em silêncio, e dá pela falta de resposta.
  const beat = setInterval(() => {
    if (!ws) return;
    if (askedAt !== null && Date.now() - askedAt > SILENCE_MS) return lost();
    if (askedAt === null && send({ t: 'ping' })) askedAt = Date.now();
  }, PING_MS);
  const offline = () => { if (!stopped && ws) lost(); };
  const back = () => { if (!stopped && ws?.readyState !== WebSocket.OPEN) lost(0); };
  addEventListener('offline', offline);
  addEventListener('online', back);

  function send(msg) {
    if (ws?.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(msg));
    return true;
  }
  open();
  return {
    send,
    stop() {
      stopped = true;
      clearInterval(beat);
      clearTimeout(timer);
      removeEventListener('offline', offline);
      removeEventListener('online', back);
      ws?.close();
    },
  };
}
