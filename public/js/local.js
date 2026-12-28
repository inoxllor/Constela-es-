// Sessão só neste aparelho, com as mesmas regras do servidor. Usada no modo Praticar.
import { practiceCode } from './codigo.js';
import { createRooms } from './rooms.js';

export function connectLocal({ sid, objects, onMessage, onStatus }) {
  const rooms = createRooms({ resume: practiceCode });
  let open = true;
  // As mensagens chegam depois, como chegariam pela rede, e nunca partilham objetos.
  const deliver = (m) => {
    const copy = structuredClone(m);
    queueMicrotask(() => {
      if (!open) return;
      if (copy.t === 'welcome') onStatus(true);
      onMessage(copy);
    });
  };
  const member = { sid, info: { name: 'Terapeuta', mic: false, cam: false }, send: deliver, close() { open = false; } };
  const room = rooms.join('pratica', 'host', member);
  rooms.handle(room, 'host', member, { t: 'restore', objects });
  return {
    send(msg) {
      if (!open) return false;
      rooms.handle(room, 'host', member, structuredClone(msg));
      return true;
    },
    stop() { open = false; },
  };
}
