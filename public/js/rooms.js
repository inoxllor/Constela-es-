import { cleanList, cleanObject, cleanPatch, keepInside } from './objects.js';
import { cleanCallUrl } from './chamada-externa.js';
import { MAX_CHAT, MAX_OBJECTS } from './shared.js';

const UNDO_LIMIT = 50;
const GESTURE_MS = 1200;
const EMPTY_ROOM_MS = 24 * 60 * 60 * 1000;
const MAX_WAITING = 10;
const CHAT_KEPT = 200;

const other = (role) => (role === 'host' ? 'guest' : 'host');

/** Uma sessão: o campo, as permissões e as duas pessoas ligadas. */
class Room {
  objects = new Map();
  guestCanMove = true;
  hostSeen = false;
  members = { host: null, guest: null };
  undo = [];
  gesture = null;
  /** Quem pediu para entrar: pid -> ligação. */
  waiting = new Map();
  expelled = new Set();
  /** Mensagens escritas, para quem perder a ligação e voltar. Só em memória. */
  chat = [];
  chatPid = null;
  chatCount = 0;
  /** Ligação de uma chamada noutra app, ou null. */
  outside = null;

  constructor(id, now) {
    this.id = id;
    this.emptySince = now;
  }

  people() {
    const guest = this.members.guest;
    return {
      waiting: [...this.waiting.values()].map((m) => ({ pid: m.pid, name: m.info.name })),
      guest: guest ? { pid: guest.pid, name: guest.info.name } : null,
      expelled: [...this.expelled],
    };
  }

  tellPeople() { this.send('host', { t: 'people', ...this.people() }); }

  isEmpty() { return !this.members.host && !this.members.guest && !this.waiting.size; }

  list() { return [...this.objects.values()]; }

  send(role, msg) { this.members[role]?.send(msg); }

  all(msg) { this.send('host', msg); this.send('guest', msg); }

  sync() { this.all({ t: 'state', objects: this.list(), guestCanMove: this.guestCanMove, canUndo: this.undo.length > 0 }); }

  remember(gesture, now) {
    // Um arrasto contínuo conta como um único passo para "Anular".
    if (gesture && this.gesture?.key === gesture && now - this.gesture.at < GESTURE_MS) {
      this.gesture.at = now;
      return;
    }
    this.gesture = gesture ? { key: gesture, at: now } : null;
    this.undo.push(this.list().map((o) => ({ ...o })));
    if (this.undo.length > UNDO_LIMIT) this.undo.shift();
  }

  mayEdit(role) { return role === 'host' || (this.hostSeen && this.guestCanMove); }
}

export function createRooms({ now = Date.now } = {}) {
  const rooms = new Map();
  const ended = new Set();

  const edits = {
    add(room, m, role, sid) {
      const obj = cleanObject(m.obj);
      if (!obj || room.objects.has(obj.id) || room.objects.size >= MAX_OBJECTS) return;
      room.remember(null, now());
      room.objects.set(obj.id, obj);
      room.all({ t: 'add', obj, by: sid });
    },
    upd(room, m, role, sid) {
      const obj = room.objects.get(m.id);
      const patch = cleanPatch(m.p);
      delete patch.kind;
      const keys = Object.keys(patch);
      if (!obj || !keys.length) return;
      room.remember(`${sid}:${m.id}:${keys}`, now());
      Object.assign(obj, patch);
      if ('x' in patch || 'z' in patch) {
        keepInside(obj);
        patch.x = obj.x;
        patch.z = obj.z;
      }
      room.all({ t: 'upd', id: m.id, p: patch, by: sid, n: Number(m.n) || 0 });
    },
    del(room, m) {
      if (!room.objects.has(m.id)) return;
      room.remember(null, now());
      room.objects.delete(m.id);
      room.all({ t: 'del', id: m.id });
    },
    undo(room) {
      const last = room.undo.pop();
      if (!last) return;
      room.gesture = null;
      room.objects = new Map(last.map((o) => [o.id, o]));
      room.sync();
    },
  };

  const hostOnly = {
    clear(room) {
      if (!room.objects.size) return;
      room.remember(null, now());
      room.objects.clear();
      room.sync();
    },
    lock(room, m) {
      room.guestCanMove = m.guestCanMove === true;
      room.sync();
    },
    /** Continua a partir de um campo guardado em ficheiro. */
    load(room, m) {
      room.remember(null, now());
      room.objects = new Map(cleanList(m.objects).map((o) => [o.id, o]));
      room.sync();
    },
    admit(room, m) { admit(room, room.waiting.get(m.pid)); },
    refuse(room, m) {
      const who = room.waiting.get(m.pid);
      if (!who) return;
      room.waiting.delete(m.pid);
      who.close(4002, 'refused');
      room.tellPeople();
    },
    /** Passa a chamada para outra app, ou de volta para aqui. */
    outside(room, m) {
      room.outside = m.url ? cleanCallUrl(m.url) : null;
      room.all({ t: 'outside', url: room.outside });
    },
    expel(room, m) {
      const who = room.members.guest;
      if (!who || who.pid !== m.pid) return;
      room.expelled.add(who.pid);
      room.members.guest = null;
      who.close(4003, 'expelled');
      room.send('host', { t: 'peer', peer: null });
      room.tellPeople();
    },
    /**
     * A primeira mensagem do terapeuta: o último campo que tinha neste aparelho.
     * Repõe a sessão se o servidor tiver reiniciado.
     */
    restore(room, m) {
      if (!room.restorable) return;
      room.restorable = false;
      const objs = [...cleanList(m.objects), ...room.list()].slice(0, MAX_OBJECTS);
      room.objects = new Map(objs.map((o) => [o.id, o]));
      room.guestCanMove = m.guestCanMove !== false;
      for (const pid of Array.isArray(m.expelled) ? m.expelled.slice(0, 200) : []) room.expelled.add(String(pid));
      room.sync();
      if (m.outside) hostOnly.outside(room, { url: m.outside });
      // Quem já estava autorizado antes do reinício volta sem pedir outra vez.
      for (const who of room.waiting.values()) if (who.hasTicket && !room.expelled.has(who.pid)) admit(room, who);
    },
    end(room) {
      ended.add(room.id);
      rooms.delete(room.id);
      room.all({ t: 'ended' });
      for (const who of room.waiting.values()) who.close(4000, 'ended');
      room.members.host?.close(4000, 'ended');
      room.members.guest?.close(4000, 'ended');
    },
  };

  const relay = {
    chat(room, m, role) {
      const text = typeof m.text === 'string' ? m.text.trim().slice(0, MAX_CHAT) : '';
      if (!text) return;
      const msg = { id: `${now().toString(36)}-${++room.chatCount}`, from: role, name: room.members[role].info.name, text, at: now() };
      room.chat.push(msg);
      if (room.chat.length > CHAT_KEPT) room.chat.shift();
      room.all({ t: 'chat', msg });
    },
    sel(room, m, role) {
      room.members[role].sel = typeof m.id === 'string' ? m.id.slice(0, 24) : null;
      room.send(other(role), { t: 'sel', id: room.members[role].sel });
    },
    media(room, m, role) {
      Object.assign(room.members[role].info, { mic: m.mic === true, cam: m.cam === true });
      room.send(other(role), { t: 'media', mic: m.mic === true, cam: m.cam === true });
    },
    sig(room, m, role) { room.send(other(role), { t: 'sig', d: m.d }); },
  };

  const getRoom = (id) => {
    if (!rooms.has(id)) rooms.set(id, new Room(id, now()));
    return rooms.get(id);
  };

  function welcome(room, role, member) {
    const peer = room.members[other(role)];
    member.send({
      t: 'welcome', role, fresh: role === 'host' && room.restorable === true,
      objects: room.list(), guestCanMove: room.guestCanMove, canUndo: room.undo.length > 0,
      chat: room.chat, outside: room.outside,
      peer: peer ? { sid: peer.sid, ...peer.info, sel: peer.sel ?? null } : null,
    });
    peer?.send({ t: 'peer', peer: { sid: member.sid, ...member.info, sel: null } });
  }

  /** Cada sessão tem um cliente de cada vez. */
  function admit(room, who) {
    if (!who || room.members.guest) return;
    room.waiting.delete(who.pid);
    room.expelled.delete(who.pid);
    room.members.guest = who;
    // Outra pessoa nunca vê o que se escreveu com a anterior.
    if (room.chatPid && room.chatPid !== who.pid) room.chat = [];
    room.chatPid = who.pid;
    welcome(room, 'guest', who);
    room.tellPeople();
  }

  function joinGuest(room, member) {
    const same = room.members.guest?.pid === member.pid;
    if (same) {
      room.members.guest.close(4001, 'replaced');
      room.members.guest = null;
    }
    room.waiting.get(member.pid)?.close(4001, 'replaced');
    room.waiting.delete(member.pid);
    const known = member.hasTicket && room.hostSeen && !room.restorable && !room.expelled.has(member.pid);
    if (!room.members.guest && (same || known)) return admit(room, member);
    if (room.waiting.size >= MAX_WAITING) return member.close(4004, 'full');
    room.waiting.set(member.pid, member);
    member.send({ t: 'waiting' });
    room.tellPeople();
  }

  return {
    isEnded: (id) => ended.has(id),
    size: () => rooms.size,

    /** @param member {{ sid, pid?, hasTicket?, info, send(msg), close(code, reason) }} */
    join(id, role, member) {
      const room = getRoom(id);
      if (role === 'guest') {
        joinGuest(room, member);
        return room;
      }
      room.members.host?.close(4001, 'replaced');
      room.members.host = member;
      if (!room.hostSeen) {
        room.hostSeen = true;
        room.restorable = true;
      }
      welcome(room, 'host', member);
      room.tellPeople();
      return room;
    },

    leave(room, role, member) {
      if (room.members[role] === member) {
        room.members[role] = null;
        room.send(other(role), { t: 'peer', peer: null });
      } else if (room.waiting.get(member.pid) === member) room.waiting.delete(member.pid);
      else return;
      if (role === 'guest') room.tellPeople();
      if (room.isEmpty()) room.emptySince = now();
    },

    /** Estado para o painel do terapeuta. */
    status(id) {
      if (ended.has(id)) return { ended: true };
      const room = rooms.get(id);
      return room ? { host: !!room.members.host, ...room.people() } : { host: false, guest: null, waiting: [] };
    },

    /** Ações do painel, sem o terapeuta estar dentro da sessão. */
    act(id, action, pid) {
      if (ended.has(id) || !['admit', 'refuse', 'expel', 'end'].includes(action)) return;
      hostOnly[action](getRoom(id), { pid });
    },

    handle(room, role, member, m) {
      if (room.members[role] !== member || !m || typeof m.t !== 'string') return;
      if (Object.hasOwn(relay, m.t)) relay[m.t](room, m, role);
      else if (Object.hasOwn(hostOnly, m.t) && role === 'host') hostOnly[m.t](room, m);
      else if (Object.hasOwn(edits, m.t) && room.mayEdit(role)) edits[m.t](room, m, role, member.sid);
    },

    sweep() {
      for (const [id, room] of rooms) {
        if (room.isEmpty() && now() - room.emptySince > EMPTY_ROOM_MS) rooms.delete(id);
      }
    },
  };
}
