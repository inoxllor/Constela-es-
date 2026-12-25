import { cleanList, cleanObject, cleanPatch, keepInside } from './objects.js';
import { MAX_OBJECTS } from '../public/js/shared.js';

const UNDO_LIMIT = 50;
const GESTURE_MS = 1200;
const EMPTY_ROOM_MS = 24 * 60 * 60 * 1000;

const other = (role) => (role === 'host' ? 'guest' : 'host');

/** Uma sessão: o campo, as permissões e as duas pessoas ligadas. */
class Room {
  objects = new Map();
  guestCanMove = true;
  hostSeen = false;
  members = { host: null, guest: null };
  undo = [];
  gesture = null;
  emptySince = 0;

  constructor(id) { this.id = id; }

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
    /** Depois de um reinício do servidor, o terapeuta devolve o último campo que tinha. */
    restore(room, m) {
      if (!room.restorable) return;
      room.restorable = false;
      const objs = [...cleanList(m.objects), ...room.list()].slice(0, MAX_OBJECTS);
      room.objects = new Map(objs.map((o) => [o.id, o]));
      room.guestCanMove = m.guestCanMove !== false;
      room.sync();
    },
    end(room) {
      ended.add(room.id);
      rooms.delete(room.id);
      room.all({ t: 'ended' });
      room.members.host?.close(4000, 'ended');
      room.members.guest?.close(4000, 'ended');
    },
  };

  const relay = {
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

  return {
    isEnded: (id) => ended.has(id),
    size: () => rooms.size,

    /** @param member {{ sid, info, send(msg), close(code, reason) }} */
    join(id, role, member) {
      let room = rooms.get(id);
      if (!room) rooms.set(id, (room = new Room(id)));
      room.members[role]?.close(4001, 'replaced');
      room.members[role] = member;
      const fresh = role === 'host' && !room.hostSeen;
      if (fresh) {
        room.hostSeen = true;
        room.restorable = true;
      }
      const peer = room.members[other(role)];
      member.send({
        t: 'welcome', role, fresh,
        objects: room.list(), guestCanMove: room.guestCanMove, canUndo: room.undo.length > 0,
        peer: peer ? { sid: peer.sid, ...peer.info, sel: peer.sel ?? null } : null,
      });
      peer?.send({ t: 'peer', peer: { sid: member.sid, ...member.info, sel: null } });
      return room;
    },

    leave(room, role, member) {
      if (room.members[role] !== member) return;
      room.members[role] = null;
      room.send(other(role), { t: 'peer', peer: null });
      if (!room.members.host && !room.members.guest) room.emptySince = now();
    },

    handle(room, role, member, m) {
      if (room.members[role] !== member || !m || typeof m.t !== 'string') return;
      if (Object.hasOwn(relay, m.t)) relay[m.t](room, m, role);
      else if (Object.hasOwn(hostOnly, m.t) && role === 'host') hostOnly[m.t](room, m);
      else if (Object.hasOwn(edits, m.t) && room.mayEdit(role)) edits[m.t](room, m, role, member.sid);
    },

    sweep() {
      for (const [id, room] of rooms) {
        if (!room.members.host && !room.members.guest && now() - room.emptySince > EMPTY_ROOM_MS) rooms.delete(id);
      }
    },
  };
}
