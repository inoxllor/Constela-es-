import { FIELD_RADIUS, KINDS, POSES, COLORS, MAX_OBJECTS, MAX_LABEL } from '../public/js/shared.js';

// Quatro casas decimais: o mesmo valor em todos os aparelhos, sem ruído de arredondamento.
const round = (v) => Math.round(v * 1e4) / 1e4;
const num = (v, min, max) =>
  typeof v === 'number' && Number.isFinite(v) ? round(Math.min(max, Math.max(min, v))) : undefined;

// Entre -π e π, com um só valor para "virado para trás".
const angle = (v) => {
  const a = round(Math.atan2(Math.sin(v), Math.cos(v)));
  return a === -3.1416 ? 3.1416 : a;
};

const readers = {
  kind: (v) => (Object.hasOwn(KINDS, v) ? v : undefined),
  label: (v) =>
    typeof v === 'string'
      ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_LABEL)
      : undefined,
  color: (v) => (COLORS.includes(v) ? v : undefined),
  pose: (v) => (POSES.includes(v) ? v : undefined),
  x: (v) => num(v, -FIELD_RADIUS, FIELD_RADIUS),
  z: (v) => num(v, -FIELD_RADIUS, FIELD_RADIUS),
  a: (v) => (typeof v === 'number' && Number.isFinite(v) ? angle(v) : undefined),
  field: (v) => num(v, 0, 1),
};

/** Fica só com os campos conhecidos e válidos. */
export function cleanPatch(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, read] of Object.entries(readers)) {
    if (!Object.hasOwn(raw, key)) continue;
    const value = read(raw[key]);
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Mantém o representante dentro do campo circular. */
export function keepInside(obj) {
  const d = Math.hypot(obj.x, obj.z);
  if (d > FIELD_RADIUS) {
    obj.x = round((obj.x * FIELD_RADIUS) / d);
    obj.z = round((obj.z * FIELD_RADIUS) / d);
  }
  return obj;
}

export function cleanObject(raw) {
  const patch = cleanPatch(raw);
  if (!patch.kind || !/^[a-z0-9]{6,24}$/i.test(raw.id)) return null;
  return keepInside({
    label: '', color: KINDS[patch.kind].color, pose: 'pe', x: 0, z: 0, a: 0, field: 0.5,
    ...patch,
    id: raw.id,
  });
}

export const cleanList = (list) =>
  (Array.isArray(list) ? list.slice(0, MAX_OBJECTS) : []).map(cleanObject).filter(Boolean);
