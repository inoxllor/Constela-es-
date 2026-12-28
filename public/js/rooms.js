import { cleanList, cleanObject, cleanPatch, keepInside } from './objects.js';
import { cleanCallUrl } from './chamada-externa.js';
import { MAX_CHAT, MAX_GROUP, MAX_OBJECTS } from './shared.js';

const UNDO_LIMIT = 50;
const GESTURE_MS = 1200;
const EMPTY_ROOM_MS = 24 * 60 * 60 * 1000;
const MAX_WAITING = 10;
const CHAT_KEPT = 200;
const SESSION_MINUTES = 60;
const MINUTE = 60 * 1000;
// Um regresso muito depois é outra sessão: o relógio recomeça.
const SAME_SESSION_MS = 4 * 60 * MINUTE;

const other = (role) => (role === 'host' ? 'guest' : 'host');
const PARTS = ['rep', 'obs'];
/** Quem veio com o cliente, pelo mesmo convite: tem o que o cliente tem. */
const PAIR = 'pair';
// O que um representante pode mudar na figura cujo lugar ocupa.
const REP_KEYS = ['x', 'z', 'a', 'pose'];

/** Uma sessão: o campo, as permissões e quem está ligado. */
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
  /** Até quando o painel do terapeuta está a ver esta sessão. */
  watchedUntil = 0;
  /** O que se disse por último a quem espera. */
  toldReady = null;
  /** Quando o cliente entrou, quanto dura a sessão e, se foi marcada, a hora de início. */
  startedAt = null;
  minutes = SESSION_MINUTES;
  planned = null;
  /** Mensagens escritas, para quem perder a ligação e voltar. Só em memória. */
  chat = [];
  chatPid = null;
  chatCount = 0;
  /** Ligação de uma chamada noutra app, ou null. */
  outside = null;

  /** Representantes e observadores ligados: pid -> ligação. */
  group = new Map();
  /** O papel de cada um, também enquanto está sem ligação: pid -> { part, stands, since }. */
  parts = new Map();
  /** Campo escondido a todos menos ao terapeuta: { by: 'host' | 'guest', name } ou null. */
  veil = null;

  constructor(id, now) {
    this.id = id;
    this.emptySince = now;
  }

  people() {
    const guest = this.members.guest;
    return {
      waiting: [...this.waiting.values()].map((m) => ({ pid: m.pid, name: m.info.name, ...(m.group ? { group: true } : {}) })),
      guest: guest ? { pid: guest.pid, name: guest.info.name } : null,
      group: this.groupList().filter((p) => p.part !== 'guest'),
      parts: [...this.parts].map(([pid, { part, stands }]) => [pid, part, stands]),
      expelled: [...this.expelled],
    };
  }

  /** Todos os que não são o terapeuta, para cada pessoa saber quem está presente. */
  groupList() {
    const guest = this.members.guest;
    return [
      ...(guest ? [{ pid: guest.pid, sid: guest.sid, ...guest.info, part: 'guest', stands: null }] : []),
      ...[...this.group.values()].map((m) => {
        const { part, stands } = this.parts.get(m.pid);
        return { pid: m.pid, sid: m.sid, ...m.info, part, stands: this.objects.has(stands) ? stands : null };
      }),
    ];
  }

  /** O terapeuta está na sessão ou com o painel aberto. */
  isWatched(t) { return !!this.members.host || this.watchedUntil > t; }

  /** Diz a quem espera se o terapeuta já pode ver o pedido, só quando isso muda. */
  tellWaiting(t) {
    const ready = this.isWatched(t);
    if (ready === this.toldReady) return;
    this.toldReady = ready;
    for (const m of this.waiting.values()) m.send({ t: 'waiting', ready });
  }

  tellGroup() { this.all({ t: 'group', list: this.groupList() }); }

  /** O relógio, só para o terapeuta. Uma sessão marcada acaba à hora marcada, mesmo que comece tarde. */
  clock() {
    if (!this.startedAt) return { startedAt: null, endsAt: null, minutes: this.minutes };
    const length = this.minutes * MINUTE;
    const onTime = this.planned && this.startedAt < this.planned + length && this.startedAt > this.planned - length;
    return { startedAt: this.startedAt, endsAt: (onTime ? this.planned : this.startedAt) + length, minutes: this.minutes };
  }

  tellClock() { this.send('host', { t: 'clock', ...this.clock() }); }

  tellPeople() { this.send('host', { t: 'people', ...this.people() }); }

  isEmpty() { return !this.members.host && !this.members.guest && !this.waiting.size && !this.group.size; }

  list() { return [...this.objects.values()]; }

  send(role, msg) { this.members[role]?.send(msg); }

  all(msg) {
    this.send('host', msg);
    this.others(msg);
  }

  /** Todos menos o terapeuta. */
  others(msg) {
    this.send('guest', msg);
    for (const m of this.group.values()) m.send(msg);
  }

  /** O cliente e quem veio com ele, sem o grupo. */
  clients(msg) {
    this.send('guest', msg);
    for (const [pid, m] of this.group) if (this.parts.get(pid).part === PAIR) m.send(msg);
  }

  bySid(sid) { return [this.members.host, this.members.guest, ...this.group.values()].find((m) => m && m.sid === sid); }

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

  mayEdit(role) { return role === 'host' || (role === 'guest' && this.hostSeen && this.guestCanMove && !this.veil); }

  /** Um representante só mexe na figura cujo lugar ocupa. */
  mayStand(member, m) {
    const mine = this.parts.get(member.pid);
    return m.t === 'upd' && !this.veil && mine?.part === 'rep' && mine.stands === m.id;
  }
}

/** @param resume cria e abre códigos para continuar noutro dia (lib/continuar.js ou codigo.js, no modo Praticar) */
export function createRooms({ now = Date.now, resume = null } = {}) {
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
      if (role === 'group') for (const k of Object.keys(patch)) if (!REP_KEYS.includes(k)) delete patch[k];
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
    admit(room, m) { admit(room, room.waiting.get(m.pid), m.part); },
    /** Muda entre representante e observador, ou o lugar que alguém ocupa. */
    part(room, m) {
      const who = room.parts.get(m.pid);
      if (!who || who.part === PAIR) return;
      if (PARTS.includes(m.part)) who.part = m.part;
      if (who.part === 'obs') {
        who.stands = null;
        Object.assign(room.group.get(m.pid)?.info ?? {}, { mic: false, cam: false });
      }
      else if ('stands' in m) {
        const id = room.objects.has(m.stands) ? m.stands : null;
        for (const p of room.parts.values()) if (id && p.stands === id) p.stands = null;
        who.stands = id;
      }
      room.tellGroup();
      room.tellPeople();
    },
    duration(room, m) {
      if (!(m.minutes >= 15 && m.minutes <= 240)) return;
      room.minutes = Math.round(m.minutes);
      room.tellClock();
    },
    /** O terapeuta esconde ou volta a mostrar o campo. */
    veil(room, m) {
      room.veil = m.on === true ? { by: 'host', name: room.members.host?.info.name ?? '' } : null;
      room.all({ t: 'veil', veil: room.veil });
    },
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
      const extra = room.group.get(m.pid);
      if (extra) {
        room.expelled.add(extra.pid);
        room.group.delete(extra.pid);
        room.parts.delete(extra.pid);
        extra.close(4003, 'expelled');
        room.tellGroup();
        return room.tellPeople();
      }
      if (!who || who.pid !== m.pid) return;
      room.expelled.add(who.pid);
      room.members.guest = null;
      who.close(4003, 'expelled');
      room.send('host', { t: 'peer', peer: null });
      room.tellGroup();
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
      if (now() - m.startedAt < SAME_SESSION_MS && m.startedAt <= now()) room.startedAt = m.startedAt;
      if (m.minutes) hostOnly.duration(room, m);
      else room.tellClock();
      for (const pid of Array.isArray(m.expelled) ? m.expelled.slice(0, 200) : []) room.expelled.add(String(pid));
      for (const [pid, part, stands] of Array.isArray(m.parts) ? m.parts.slice(0, MAX_GROUP).filter(Array.isArray) : []) {
        if (part === PAIR || PARTS.includes(part)) room.parts.set(String(pid), { part, stands: typeof stands === 'string' ? stands : null, since: now() });
      }
      if (m.veil) room.veil = { by: m.veil.by === 'guest' ? 'guest' : 'host', name: String(m.veil.name ?? '').slice(0, 40), ...(m.veil.by === 'guest' ? { pid: String(m.veil.pid ?? ''), ready: m.veil.ready === true } : {}) };
      room.sync();
      if (room.veil) room.all({ t: 'veil', veil: room.veil });
      if (m.outside) hostOnly.outside(room, { url: m.outside });
      // Quem já estava autorizado antes do reinício volta sem pedir outra vez.
      for (const who of room.waiting.values()) if (who.hasTicket && !room.expelled.has(who.pid) && (!who.group || room.parts.has(who.pid))) {
        if (room.parts.get(who.pid)?.part === PAIR) admitPair(room, who);
        else admit(room, who);
      }
      room.tellPeople();
    },
    /** Gera um código com o campo atual. Com `share`, aparece também no ecrã do cliente. */
    code(room, m) {
      if (!resume || !room.objects.size) return;
      const code = resume.seal(room.list());
      room.send('host', { t: 'code', code });
      if (m.share === true) room.clients({ t: 'code', code });
    },
    end(room, m) {
      ended.add(room.id);
      rooms.delete(room.id);
      const code = m?.code === true && resume && room.objects.size ? resume.seal(room.list()) : null;
      // O grupo sabe que terminou, mas o código é só do terapeuta e do cliente.
      room.send('host', { t: 'ended', code });
      room.clients({ t: 'ended', code });
      for (const [pid, m] of room.group) if (room.parts.get(pid).part !== PAIR) m.send({ t: 'ended' });
      for (const who of room.waiting.values()) who.close(4000, 'ended');
      room.members.host?.close(4000, 'ended');
      room.members.guest?.close(4000, 'ended');
      for (const who of room.group.values()) who.close(4000, 'ended');
    },
  };

  const relay = {
    /** Monta o campo que vem num código. O cliente só o faz com o campo vazio; senão, decide o terapeuta. */
    resume(room, m, role, member) {
      if (role === 'group' || !resume) return;
      const found = typeof m.code === 'string' && m.code.length < 16000 ? resume.open(m.code) : null;
      if (!found) return member.send({ t: 'resumed', ok: false });
      if (role !== 'host' && (room.objects.size || room.veil)) {
        room.send('host', { t: 'resumeAsk', name: member.info.name, code: m.code, at: found.at });
        return member.send({ t: 'resumed', ok: true, asked: true });
      }
      room.remember(null, now());
      room.objects = new Map(found.objects.map((o) => [o.id, o]));
      room.sync();
      room.send('host', { t: 'resumed', ok: true, at: found.at });
      room.clients({ t: 'resumed', ok: true, at: found.at });
    },
    /** O cliente pede para parar: o campo tapa-se já, sem esperar pelo terapeuta. */
    stop(room, m, role, member) {
      if (role === 'host' || room.veil?.by === 'guest') return;
      room.veil = { by: 'guest', name: member.info.name, pid: member.pid, ready: false };
      room.all({ t: 'veil', veil: room.veil });
    },
    /** Quem pediu para parar diz que já pode continuar. É o terapeuta que volta a mostrar o campo. */
    ready(room, m, role, member) {
      if (room.veil?.by !== 'guest' || room.veil.pid !== member.pid) return;
      room.veil = { ...room.veil, ready: m.on === true };
      room.all({ t: 'veil', veil: room.veil });
    },
    chat(room, m, role, member) {
      const text = typeof m.text === 'string' ? m.text.trim().slice(0, MAX_CHAT) : '';
      if (!text) return;
      const msg = { id: `${now().toString(36)}-${++room.chatCount}`, from: role, pid: member.pid, name: member.info.name, text, at: now() };
      room.chat.push(msg);
      if (room.chat.length > CHAT_KEPT) room.chat.shift();
      room.all({ t: 'chat', msg });
    },
    sel(room, m, role, member) {
      if (role === 'group') return;
      member.sel = typeof m.id === 'string' ? m.id.slice(0, 24) : null;
      if (role === 'host') room.others({ t: 'sel', id: member.sel });
      else if (member === room.members.guest) room.send('host', { t: 'sel', id: member.sel });
    },
    media(room, m, role, member) {
      // Quem só observa não emite som nem imagem.
      if (role === 'group' && room.parts.get(member.pid).part !== 'rep') return;
      const on = { mic: m.mic === true, cam: m.cam === true, blocked: m.blocked === true };
      Object.assign(member.info, on);
      if (role === 'host') return room.others({ t: 'media', ...on });
      if (member === room.members.guest) room.send('host', { t: 'media', ...on });
      if (room.group.size) room.tellGroup();
    },
    /** Sinais da chamada, de uma pessoa para outra. */
    sig(room, m, role, member) {
      const to = typeof m.to === 'string' ? room.bySid(m.to) : role === 'group' ? null : room.members[other(role)];
      if (to && to !== member) to.send({ t: 'sig', from: member.sid, d: m.d });
    },
  };

  const getRoom = (id) => {
    if (!rooms.has(id)) rooms.set(id, new Room(id, now()));
    return rooms.get(id);
  };

  function welcome(room, role, member) {
    const peer = role === 'group' ? room.members.host : room.members[other(role)];
    // Quem entra no grupo só lê o que se escreveu depois de lá estar.
    const since = room.parts.get(member.pid)?.since ?? 0;
    member.send({
      t: 'welcome', role, me: member.pid ?? null, fresh: role === 'host' && room.restorable === true,
      objects: room.list(), guestCanMove: room.guestCanMove, canUndo: room.undo.length > 0,
      chat: room.chat.filter((c) => c.at >= since), outside: room.outside, veil: room.veil, group: room.groupList(),
      peer: peer ? { sid: peer.sid, ...peer.info, sel: peer.sel ?? null } : null,
    });
    const me = { t: 'peer', peer: { sid: member.sid, ...member.info, sel: null } };
    if (role === 'host') room.others(me);
    else if (member === room.members.guest) peer?.send(me);
    if (role !== 'host') room.tellGroup();
  }

  /** Um cliente principal. Quem vier com ele, pelo mesmo convite, entra como par e só se o terapeuta o disser. */
  function admit(room, who, part) {
    if (who?.group) return admitGroup(room, who, part);
    if (who && part === PAIR && room.members.guest) return admitPair(room, who);
    if (!who || room.members.guest) return;
    room.waiting.delete(who.pid);
    room.expelled.delete(who.pid);
    room.members.guest = who;
    room.parts.delete(who.pid);
    // Outra pessoa nunca vê o que se escreveu com a anterior.
    if (room.chatPid && room.chatPid !== who.pid) room.chat = [];
    room.chatPid = who.pid;
    if (!room.startedAt || now() - room.startedAt > SAME_SESSION_MS) room.startedAt = now();
    room.tellClock();
    welcome(room, 'guest', who);
    room.tellPeople();
  }

  function admitPair(room, who) {
    if (room.group.size >= MAX_GROUP) return;
    room.waiting.delete(who.pid);
    room.expelled.delete(who.pid);
    if (!room.parts.has(who.pid)) room.parts.set(who.pid, { part: PAIR, stands: null, since: now() });
    room.group.set(who.pid, who);
    welcome(room, 'guest', who);
    room.tellPeople();
  }

  /** Representantes e observadores entram por outro convite e também esperam por autorização. */
  function admitGroup(room, who, part) {
    if (room.group.size >= MAX_GROUP) return;
    room.waiting.delete(who.pid);
    room.expelled.delete(who.pid);
    const known = room.parts.get(who.pid);
    if (!known) room.parts.set(who.pid, { part: PARTS.includes(part) ? part : 'obs', stands: null, since: now() });
    else if (PARTS.includes(part)) known.part = part;
    room.group.set(who.pid, who);
    welcome(room, 'group', who);
    room.tellPeople();
  }

  function joinGroup(room, member) {
    const same = room.group.get(member.pid);
    if (same) {
      room.group.delete(member.pid);
      same.close(4001, 'replaced');
    }
    room.waiting.get(member.pid)?.close(4001, 'replaced');
    room.waiting.delete(member.pid);
    const known = member.hasTicket && room.hostSeen && !room.restorable && room.parts.has(member.pid) && !room.expelled.has(member.pid);
    if (known && room.group.size < MAX_GROUP) return admitGroup(room, member);
    wait(room, member);
  }

  function wait(room, member) {
    if (room.waiting.size >= MAX_WAITING) return member.close(4004, 'full');
    room.tellWaiting(now());
    room.waiting.set(member.pid, member);
    member.send({ t: 'waiting', ready: room.toldReady });
    room.tellPeople();
  }

  function joinGuest(room, member) {
    const same = room.members.guest?.pid === member.pid;
    if (same) {
      room.members.guest.close(4001, 'replaced');
      room.members.guest = null;
    }
    // O par que volta a abrir o convite noutro separador.
    room.group.get(member.pid)?.close(4001, 'replaced');
    room.group.delete(member.pid);
    room.waiting.get(member.pid)?.close(4001, 'replaced');
    room.waiting.delete(member.pid);
    const known = member.hasTicket && room.hostSeen && !room.restorable && !room.expelled.has(member.pid);
    if (known && room.parts.get(member.pid)?.part === PAIR) return admitPair(room, member);
    if (!room.members.guest && (same || known)) return admit(room, member);
    wait(room, member);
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
      if (role === 'group') {
        member.group = true;
        joinGroup(room, member);
        return room;
      }
      room.members.host?.close(4001, 'replaced');
      room.members.host = member;
      if (!room.hostSeen) {
        room.hostSeen = true;
        room.restorable = true;
      }
      welcome(room, 'host', member);
      room.tellClock();
      room.tellPeople();
      room.tellWaiting(now());
      return room;
    },

    leave(room, role, member) {
      if (room.group.get(member.pid) === member) {
        room.group.delete(member.pid);
        room.tellGroup();
      } else if (role !== 'group' && room.members[role] === member) {
        room.members[role] = null;
        if (role === 'host') {
          room.others({ t: 'peer', peer: null });
          room.tellWaiting(now());
        }
        else {
          room.send('host', { t: 'peer', peer: null });
          room.tellGroup();
        }
      } else if (room.waiting.get(member.pid) === member) room.waiting.delete(member.pid);
      else return;
      if (role !== 'host') room.tellPeople();
      if (room.isEmpty()) room.emptySince = now();
    },

    /** A hora e a duração de uma sessão marcada no site. */
    plan(id, { start, minutes }) {
      const room = getRoom(id);
      if (room.planned !== start) Object.assign(room, { planned: start, minutes });
    },

    /** O painel do terapeuta está aberto e vê os pedidos desta sessão. */
    watch(id, ms) {
      const room = rooms.get(id);
      if (!room) return;
      room.watchedUntil = now() + ms;
      room.tellWaiting(now());
    },

    /** Estado para o painel do terapeuta. */
    status(id) {
      if (ended.has(id)) return { ended: true };
      const room = rooms.get(id);
      return room ? { host: !!room.members.host, ...room.people() } : { host: false, guest: null, waiting: [], group: [] };
    },

    /** Ações do painel, sem o terapeuta estar dentro da sessão. */
    act(id, action, pid, part) {
      if (ended.has(id) || !['admit', 'refuse', 'expel', 'end'].includes(action)) return;
      hostOnly[action](getRoom(id), { pid, part });
    },

    handle(room, role, member, m) {
      if ((room.members[role] !== member && room.group.get(member.pid) !== member) || !m || typeof m.t !== 'string') return;
      if (Object.hasOwn(relay, m.t)) relay[m.t](room, m, role, member);
      else if (Object.hasOwn(hostOnly, m.t) && role === 'host') hostOnly[m.t](room, m);
      else if (Object.hasOwn(edits, m.t) && (role === 'group' ? room.mayStand(member, m) : room.mayEdit(role))) edits[m.t](room, m, role, member.sid);
    },

    sweep() {
      for (const [id, room] of rooms) {
        room.tellWaiting(now());
        if (room.isEmpty() && now() - room.emptySince > EMPTY_ROOM_MS) rooms.delete(id);
      }
    },
  };
}
