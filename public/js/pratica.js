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

// Quem é da família leva artigo: "a mãe". Um nome próprio fica como está.
const HER = 'mãe avó tia irmã filha companheira mulher esposa menina pessoa neta prima sobrinha madrasta sogra equipa'.split(' ');
const HIS = 'pai avô tio irmão filho companheiro homem marido menino bebé neto primo sobrinho padrasto sogro'.split(' ');
function article(name) {
  const first = name.toLowerCase().split(/[^\p{L}]+/u)[0];
  return HER.includes(first) ? 'a' : HIS.includes(first) ? 'o' : '';
}
const small = (name) => name[0].toLowerCase() + name.slice(1);
const the = (o) => (article(nameOf(o)) ? `${article(nameOf(o))} ${small(nameOf(o))}` : nameOf(o));
const of = (o) => (article(nameOf(o)) ? `d${the(o)}` : `de ${nameOf(o)}`);
const start = (o) => the(o)[0].toUpperCase() + the(o).slice(1);

/** O que o representante sente neste lugar. É uma simulação, feita só das posições. */
export function voice(o, objects) {
  if (!isPerson(o)) return '';
  const others = objects.filter((p) => p.id !== o.id && isPerson(p)).sort((a, b) => dist(o, a) - dist(o, b));
  const looking = others.filter((p) => sees(p, o));
  const lying = others.find((p) => p.pose === 'deitado' && dist(o, p) < 2.4 && facing(o, p) > 0.7);
  if (o.pose === 'deitado') {
    return looking.length ? `${start(looking[0])} vê-me. Já posso descansar.` : 'Ninguém olha para mim. Ainda estou à espera.';
  }
  if (!others.length) return 'Só há silêncio à minha volta. Falta aqui alguém.';
  if (dist(o, others[0]) < 0.6) return `${start(others[0])} está perto demais. Preciso de espaço para respirar.`;
  if (o.pose === 'baixo') {
    const support = others.find((p) => sees(p, o) && backTo(o, p) && dist(o, p) < 2.6);
    if (support) return `Os olhos ainda pesam, mas sinto ${the(support)} atrás de mim.`;
    return lying ? `Não consigo tirar os olhos ${of(lying)}.` : 'Vejo alguém ali em baixo, e mais ninguém olha para lá.';
  }
  const pair = couples(objects.filter(isPerson)).find(([a, b]) => a.id !== o.id && b.id !== o.id && between(o, a, b));
  if (pair) return `Tenho ${the(pair[0])} de um lado e ${the(pair[1])} do outro. Quase não me consigo mexer.`;
  if (lying) return `Algo em mim quer ficar junto ${of(lying)}. O resto parece longe.`;
  const met = others.find((p) => sees(o, p) && sees(p, o));
  const support = others.find((p) => sees(p, o) && backTo(o, p) && dist(o, p) < 2.6);
  const blocking = met && others.find((p) => p !== met && p.pose === 'pe' && between(p, o, met));
  if (blocking) return `Procuro ${the(met)}, mas ${the(blocking)} está no meio e tapa-me a vista.`;
  if (met && support) return `Vejo ${the(met)} e tenho ${the(support)} atrás de mim. Estou bem aqui.`;
  if (met) {
    return dist(o, met) > 3 ? `Vejo ${the(met)} ao longe. Gostava de estar mais perto.` : `${start(met)} olha para mim e eu para ${the(met)}. O peito abre.`;
  }
  const seen = others.find((p) => sees(o, p));
  if (seen) {
    if (seen.pose === 'baixo') return `${start(seen)} carrega um peso. Quero ajudar e fico sem força.`;
    return backTo(seen, o) ? `Só vejo as costas ${of(seen)}. Fico alerta, como quem toma conta.` : `Olho para ${the(seen)}, mas não me vê.`;
  }
  if (support) return `Sinto ${the(support)} atrás de mim. As costas aquecem.`;
  if (looking.length) return `Sinto que ${the(looking[0])} olha para mim. Ainda não consigo virar-me.`;
  if (dist(o, others[0]) > 2.3) return 'Estou longe de todos e ninguém olha para cá.';
  const back = others.find((p) => backTo(o, p) && dist(o, p) < 2);
  if (back) return `Sei que ${the(back)} está atrás de mim, mas não sinto ligação. Faz frio.`;
  const r = Math.hypot(o.x, o.z);
  if (r > FIELD_RADIUS / 4 && Math.sin(o.a) * o.x + Math.cos(o.a) * o.z > 0.5 * r) return 'Algo me puxa para fora. Procuro alguém que não está aqui.';
  return 'Estou aqui, mas não vejo ninguém. Sinto pouco.';
}

/** O nome do cliente de um caso: a primeira palavra da linha que o apresenta. */
export const clientName = (c) => /^\p{L}+/u.exec(c.line)[0];
/** O campo como as vozes o dizem: num caso, o cliente tem nome próprio. */
export const withName = (c, objects) => (c ? objects.map((o) => (o.label === 'Cliente' ? { ...o, label: clientName(c) } : o)) : objects);

/** Os textos de um caso com o nome próprio de quem é cliente. As funções que leem o campo ficam como estão. */
export function named(c, value) {
  if (!c) return value;
  if (typeof value === 'string') return value.replace(/\bCliente\b/g, clientName(c));
  if (Array.isArray(value)) return value.map((v) => named(c, v));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, named(c, v)]));
  return value;
}

/** Todas as vozes do campo, para a lista. */
export const voices = (objects) => objects.filter(isPerson).map((o) => ({ id: o.id, name: nameOf(o), text: voice(o, objects) }));
