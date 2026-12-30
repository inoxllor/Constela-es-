// Regras do modo Praticar: o que cada representante diz e que movimentos já aconteceram.
import { backTo, between, couples, dist, facing, plain, sees } from './leitura.js';
import { FIELD_RADIUS, KINDS } from './shared.js';

const isPerson = (o) => !!KINDS[o.kind].person;
const nameOf = (o) => o.label || KINDS[o.kind].name;

/** Perguntas sobre o campo, pelos nomes. Se faltar alguém, a resposta é não. */
export function questions(objects) {
  // Primeiro o nome exato: sem acentos, Avó e Avô seriam iguais.
  const get = (name) => objects.find((o) => o.label === name) ?? objects.find((o) => plain(o.label) === plain(name))
    ?? objects.find((o) => plain(o.label).split(/[^a-z]+/).includes(plain(name)));
  const ask = (test) => (a, b, ...rest) => {
    const [x, y] = [get(a), get(b)];
    return !!x && !!y && test(x, y, ...rest);
  };
  return {
    has: (name) => !!get(name),
    pose: (name, pose) => get(name)?.pose === pose,
    sees: ask(sees),
    faces: ask((a, b) => a.pose === 'pe' && facing(a, b) > 0.6),
    away: ask((a, b) => facing(a, b) < 0),
    near: ask((a, b, d) => dist(a, b) < d),
    behind: ask((a, b) => sees(a, b) && backTo(b, a) && dist(a, b) < 2.6),
    between: ask((c, a, name) => !!get(name) && between(c, a, get(name))),
  };
}

export function progress(c, objects) {
  const q = questions(objects);
  return c.goals.map(([text, test]) => ({ text, done: test(q) }));
}

/** O que o representante sente neste lugar. É uma simulação, feita só das posições. */
export function voice(o, objects) {
  if (!isPerson(o)) return '';
  const others = objects.filter((p) => p.id !== o.id && isPerson(p)).sort((a, b) => dist(o, a) - dist(o, b));
  const looking = others.filter((p) => sees(p, o));
  const lying = others.find((p) => p.pose === 'deitado' && dist(o, p) < 2.4 && facing(o, p) > 0.7);
  if (o.pose === 'deitado') {
    return looking.length ? `${nameOf(looking[0])} vê-me. Já posso descansar.` : 'Ninguém olha para mim. Ainda estou à espera.';
  }
  if (!others.length) return 'Só há silêncio à minha volta. Falta aqui alguém.';
  if (dist(o, others[0]) < 0.6) return `${nameOf(others[0])} está perto demais. Preciso de espaço para respirar.`;
  if (o.pose === 'baixo') {
    const support = others.find((p) => sees(p, o) && backTo(o, p) && dist(o, p) < 2.6);
    if (support) return `Os olhos ainda pesam, mas sinto ${nameOf(support)} atrás de mim.`;
    return lying ? `Não consigo tirar os olhos de ${nameOf(lying)}.` : 'Vejo alguém ali em baixo, e mais ninguém olha para lá.';
  }
  const pair = couples(objects.filter(isPerson)).find(([a, b]) => a.id !== o.id && b.id !== o.id && between(o, a, b));
  if (pair) return `Tenho ${nameOf(pair[0])} de um lado e ${nameOf(pair[1])} do outro. Quase não me consigo mexer.`;
  if (lying) return `Algo em mim quer ficar junto de ${nameOf(lying)}. O resto parece longe.`;
  const met = others.find((p) => sees(o, p) && sees(p, o));
  const support = others.find((p) => sees(p, o) && backTo(o, p) && dist(o, p) < 2.6);
  const blocking = met && others.find((p) => p !== met && p.pose === 'pe' && between(p, o, met));
  if (blocking) return `Procuro ${nameOf(met)}, mas ${nameOf(blocking)} está no meio e tapa-me a vista.`;
  if (met && support) return `Vejo ${nameOf(met)} e tenho ${nameOf(support)} atrás de mim. Estou bem aqui.`;
  if (met) {
    return dist(o, met) > 3 ? `Vejo ${nameOf(met)} ao longe. Gostava de estar mais perto.` : `${nameOf(met)} olha para mim e eu para ${nameOf(met)}. O peito abre.`;
  }
  const seen = others.find((p) => sees(o, p));
  if (seen) {
    if (seen.pose === 'baixo') return `${nameOf(seen)} carrega um peso. Quero ajudar e fico sem força.`;
    return backTo(seen, o) ? `Só vejo as costas de ${nameOf(seen)}. Fico alerta, como quem toma conta.` : `Olho para ${nameOf(seen)}, mas não me vê.`;
  }
  if (support) return `Sinto ${nameOf(support)} atrás de mim. As costas aquecem.`;
  if (looking.length) return `Sinto que ${nameOf(looking[0])} olha para mim. Ainda não consigo virar-me.`;
  if (dist(o, others[0]) > 2.3) return 'Estou longe de todos e ninguém olha para cá.';
  const back = others.find((p) => backTo(o, p) && dist(o, p) < 2);
  if (back) return `Sei que ${nameOf(back)} está atrás de mim, mas não sinto ligação. Faz frio.`;
  const r = Math.hypot(o.x, o.z);
  if (r > FIELD_RADIUS / 4 && Math.sin(o.a) * o.x + Math.cos(o.a) * o.z > 0.5 * r) return 'Algo me puxa para fora. Procuro alguém que não está aqui.';
  return 'Estou aqui, mas não vejo ninguém. Sinto pouco.';
}

/** O nome do cliente de um caso: a primeira palavra da linha que o apresenta. */
export const clientName = (c) => /^\p{L}+/u.exec(c.line)[0];
/** O campo como as vozes o dizem: num caso, o cliente tem nome próprio. */
export const withName = (c, objects) => (c ? objects.map((o) => (o.label === 'Cliente' ? { ...o, label: clientName(c) } : o)) : objects);

/** Todas as vozes do campo, para a lista. */
export const voices = (objects) => objects.filter(isPerson).map((o) => ({ id: o.id, name: nameOf(o), text: voice(o, objects) }));
