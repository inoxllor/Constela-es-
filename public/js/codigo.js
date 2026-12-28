// O campo dentro de um código. As sessões cifram-no no servidor (lib/continuar.js).
// A prática não tem servidor nem segredo: o código dela só está codificado, começa por PREFIX e as sessões também o abrem.
import { cleanList } from './objects.js';
import { COLORS, KINDS, POSES } from './shared.js';

const VERSION = 1;
const PREFIX = 'pratica.';
const KIND_LIST = Object.keys(KINDS);
const round = (n, k) => Math.round(n * k) / k;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

export const pack = (objects, at) => JSON.stringify([VERSION, at, objects.map((o) => [KIND_LIST.indexOf(o.kind), o.label, round(o.x, 100), round(o.z, 100), round(o.a, 100), POSES.indexOf(o.pose), round(o.field, 100), COLORS.includes(o.color) ? COLORS.indexOf(o.color) : o.color])]);

/** @returns {{ objects: object[], at: number } | null} */
export function unpack(text) {
  const [version, at, rows] = JSON.parse(text);
  if (version !== VERSION || !Number.isFinite(at)) return null;
  return { at, objects: cleanList(rows.map(([kind, label, x, z, a, pose, field, color]) => ({ id: newId(), kind: KIND_LIST[kind], label, x, z, a, pose: POSES[pose], field, color: COLORS[color] ?? color }))) };
}

export const practiceCode = {
  seal: (objects, now = Date.now()) => PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(pack(objects, now)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''),
  open(code) {
    try {
      const text = String(code).replace(/\s/g, '');
      if (!text.startsWith(PREFIX) || text.length > 16000) return null;
      const raw = atob(text.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/'));
      return unpack(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    } catch { return null; }
  },
};
