// Leitura do campo para o terapeuta: reconhece padrões nas posições e propõe
// entradas da base de frases. São hipóteses, calculadas só no aparelho do terapeuta.
import { fill } from './base.js';
import { FIELD_RADIUS, KINDS } from './shared.js';

const ROLES = [
  ['cliente', /^(cliente|eu)$/],
  ['mae', /^(mae|mama)$/],
  ['pai', /^(pai|papa)$/],
  ['par', /^(companheir[oa]|marido|espos[oa]|namorad[oa]|parceir[oa]|mulher)$/],
  ['filho', /^(filh[oa]s?|bebe)$/],
  ['irmao', /^(irma|irmao|irmaos|irmas)$/],
  ['avo', /^(bis)?avos?$/],
  ['antepassado', /^(antepassad[oa]s?|ancestr\w+)$/],
  ['morte', /^morte$/],
  ['sintoma', /^(sintoma|doenca|dor|vicio)$/],
  ['segredo', /^segredo$/],
  ['trabalho', /^(trabalho|emprego|empresa)$/],
  ['dinheiro', /^(dinheiro|divida)s?$/],
  ['heranca', /^(heranca|partilha)s?$/],
  ['objetivo', /^objetivos?$/],
  ['opcao', /^opca?o(es)?$/],
];

export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** O papel vem da primeira palavra conhecida do nome: "Ana (mãe)" conta como mãe. */
export function roleOf(obj) {
  for (const word of plain(obj.label).split(/[^a-z]+/)) {
    for (const [role, re] of ROLES) if (re.test(word)) return role;
  }
  return null;
}

const isParentRole = (r) => r === 'mae' || r === 'pai';
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** 1: olha de frente; -1: está de costas. */
export function facing(a, b) {
  const d = dist(a, b);
  return d < 0.01 ? 0 : (Math.sin(a.a) * (b.x - a.x) + Math.cos(a.a) * (b.z - a.z)) / d;
}
export const sees = (a, b) => a.pose === 'pe' && facing(a, b) > 0.82;
export const backTo = (a, b) => a.pose !== 'deitado' && facing(a, b) < -0.35;

/** Está entre os dois, perto da linha que os une. */
export function between(c, a, b) {
  const len2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
  if (len2 < 0.5) return false;
  const t = ((c.x - a.x) * (b.x - a.x) + (c.z - a.z) * (b.z - a.z)) / len2;
  if (t < 0.2 || t > 0.8) return false;
  return Math.hypot(a.x + t * (b.x - a.x) - c.x, a.z + t * (b.z - a.z) - c.z) < 0.6;
}

const pairs = (list) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]));
/** "Mãe biológica" ou "Mãe do Rui" não fazem casal com outra mãe só pelo nome. */
const otherParent = (o) => /\b(biologic[oa]|adotiv[oa]|d[aeo]s?)\b/.test(plain(o.label));
/** Duas mães ou dois pais do cliente, quando são os únicos pais no campo. */
export function sameSexParents(list) {
  const parents = list.filter((o) => isParentRole(roleOf(o)));
  return parents.length === 2 && roleOf(parents[0]) === roleOf(parents[1]) && !parents.some(otherParent) ? parents : null;
}
/** Os casais que o campo mostra, pelos papéis. */
export function couples(list) {
  const same = sameSexParents(list);
  return [...pairs(list).filter(([a, b]) => ['mae,pai', 'cliente,par'].includes([roleOf(a), roleOf(b)].sort().join())), ...(same ? [same] : [])];
}

/** Situações da base que se reconhecem no campo, da mais específica para a mais geral. */
export function readField(objects) {
  const all = objects.map((o) => ({ ...o, role: roleOf(o), name: o.label || KINDS[o.kind].name }));
  const people = all.filter((o) => KINDS[o.kind].person);
  const client = all.find((o) => o.role === 'cliente');
  const found = [];
  /** @param who as pessoas da situação, pela letra que têm na base */
  const add = (weight, situation, who, names = {}) => found.push({
    weight, situation, people: Object.values(who).map((o) => o.id),
    names: { ...Object.fromEntries(Object.entries(who).map(([k, o]) => [k, o.name])), ...names },
  });
  const explained = (o) => found.some((f) => f.people.includes(o.id));

  const parentOf = (p, c) => {
    if (isParentRole(p.role)) return c.role === 'cliente' || c.role === 'irmao' || (!client && c.role === 'filho');
    if (p.role === 'avo') return isParentRole(c.role);
    return (p.role === 'cliente' || p.role === 'par') && c.role === 'filho';
  };

  for (const [a, b] of couples(people)) {
    const c = people.find((o) => parentOf(a, o) && parentOf(b, o) && between(o, a, b));
    if (c) add(100, 'triangulo', { a, b, c });
    else if (backTo(a, b)) add(60, 'casal', { a, b });
    else if (backTo(b, a)) add(60, 'casal', { a: b, b: a });
  }

  for (const a of people) {
    for (const c of people) {
      if (a === c || !parentOf(a, c)) continue;
      const d = dist(a, c);
      if (a.pose !== 'pe' && d < 3 && (sees(c, a) || d < 1.3)) add(95, 'substituicao', { a, c });
      else if (backTo(a, c) && sees(c, a) && d < 2) add(80, 'amparo', { a, c });
      else if (sees(a, c) && backTo(c, a) && d < 2.5) add(30, 'forca', { a, c });
      else if (sees(a, c) && sees(c, a)) add(28, 'encontro', { a, c });
      else if (backTo(c, a) || (d > 3.4 && !sees(c, a))) add(65, 'interrompido', { a, c });
    }
  }

  for (const b of all.filter((o) => o.role === 'morte' || (KINDS[o.kind].person && o.pose === 'deitado'))) {
    const a = people.find((o) => o !== b && o.pose !== 'deitado' && !(o.pose === 'pe' && parentOf(b, o))
      && dist(o, b) < 2.2 && facing(o, b) > 0.7);
    if (a) add(90, 'seguir', { a, b });
  }

  for (const a of people) if (a.pose === 'baixo' && !explained(a)) add(70, 'chao', { a });

  if (people.length >= 3) {
    for (const a of people) {
      const others = people.filter((o) => o !== a);
      if (others.every((o) => dist(a, o) > 2.3 && !sees(o, a))) add(85, 'excluido', { a });
    }
  }

  if (all.length >= 2) {
    for (const a of people) {
      const r = Math.hypot(a.x, a.z);
      const outward = Math.sin(a.a) * a.x + Math.cos(a.a) * a.z > 0.5 * r;
      if (a.pose === 'pe' && r > 0.8 && outward && !explained(a) && !all.some((o) => o !== a && facing(a, o) > 0.6)) add(50, 'fora', { a });
    }
  }

  // Temas colocados no campo abrem a entrada correspondente da base.
  const speaker = { a: client?.name ?? 'Cliente' };
  for (const [role, weight] of [['sintoma', 55], ['segredo', 45], ['trabalho', 42], ['dinheiro', 42]]) {
    const b = all.find((o) => o.role === role);
    if (b) add(weight, role, { b }, speaker);
  }

  const estate = all.find((o) => o.role === 'heranca');
  const sibling = people.find((o) => o.role === 'irmao');
  if (estate) add(43, ...(sibling ? ['heranca', { b: sibling, c: estate }] : ['dinheiro', { b: estate }]), speaker);

  const goal = all.find((o) => o.role === 'objetivo');
  if (goal) add(41, 'objetivo', { b: goal }, speaker);
  const options = all.filter((o) => o.role === 'opcao');
  if (options.length === 2) add(46, 'escolha', { b: options[0], c: options[1] }, speaker);

  if (client && people.length >= 3 && !sameSexParents(people)) {
    const missing = [['mae', 'a mãe'], ['pai', 'o pai']].filter(([r]) => !all.some((o) => o.role === r));
    if (missing.length === 1) add(40, 'falta', { c: client }, { a: missing[0][1] });
  }

  return found.sort((x, y) => y.weight - x.weight).slice(0, 6)
    .map(({ situation, names }) => ({ kind: situation, ...fill(situation, names) }));
}

const POINTS = ['Sul', 'Sueste', 'Este', 'Nordeste', 'Norte', 'Noroeste', 'Oeste', 'Sudoeste'];
const SHORT = ['S', 'SE', 'E', 'NE', 'N', 'NO', 'O', 'SO'];
/** Ponto cardeal para onde aponta um ângulo do campo (Norte fica ao fundo). */
export function compass(a) {
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  return { name: POINTS[i], short: SHORT[i] };
}
export const CARDINALS = [
  { text: 'N', x: 0, z: -FIELD_RADIUS }, { text: 'S', x: 0, z: FIELD_RADIUS },
  { text: 'E', x: FIELD_RADIUS, z: 0 }, { text: 'O', x: -FIELD_RADIUS, z: 0 },
];
