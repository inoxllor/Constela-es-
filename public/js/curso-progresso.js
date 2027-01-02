// O progresso do aluno, só neste navegador.
const KEY = 'curso';
/** A ordem dos módulos, para quem precisa do número sem carregar os textos. */
export const ORDER = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm7b', 'm8', 'm9', 'm10'];
/** Parte de respostas certas para passar num quiz ou no teste. */
export const PASS = 0.7;
export const isPass = (right, total) => right >= Math.ceil(total * PASS);

/** O módulo 7 passou a dois. Quem já tinha feito o quiz antigo fica com os dois feitos. */
function split(saved) {
  if (saved.parts) return saved;
  const quiz = saved.quiz?.m7 ? { m7b: saved.quiz.m7, ...saved.quiz } : saved.quiz ?? {};
  const { m7: _, ...audio } = saved.audio ?? {};
  return { ...saved, quiz, audio, parts: 2 };
}

const EMPTY = { parts: 2, place: null, quiz: {}, seenQuiz: {}, seenExam: {}, exam: null, results: [], open: {}, notes: {}, audio: {}, review: {}, heard: {}, name: '' };
let memory = null;

export function read() {
  if (memory) return memory;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* sem armazenamento ou texto estragado */ }
  memory = { ...structuredClone(EMPTY), ...(saved && typeof saved === 'object' ? split(saved) : {}) };
  return memory;
}

export function save(patch) {
  memory = { ...read(), ...patch };
  // Em navegação privada pode não haver onde guardar: o curso continua, sem memória.
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* fica só em memória */ }
}

export function countSeen(kind, items) {
  const seen = { ...read()[kind] };
  for (const { id } of items) seen[id] = (seen[id] ?? 0) + 1;
  save({ [kind]: seen });
}

/** Um quiz a meio, para continuar depois de fechar a página. Sem quiz, esquece-o. */
export function keepQuiz(moduleId, quiz) {
  const { [moduleId]: _, ...open } = read().open;
  save({ open: quiz ? { ...open, [moduleId]: quiz } : open });
}

const DAY = 86400000;
/** Dias até voltar a perguntar: dois depois de errar, mais a cada resposta certa. À terceira certa, sai da lista. */
const WAIT = [2, 7, 21];

/** Uma resposta errada entra na lista de revisão. As certas, num quiz ou no teste, não mexem nela. */
export function noteWrong(ids, now = Date.now()) {
  if (!ids.length) return;
  save({ review: { ...read().review, ...Object.fromEntries(ids.map((id) => [id, { due: now + WAIT[0] * DAY, step: 0 }])) } });
}
/** Resposta dada na revisão: certa volta mais tarde ou sai da lista, errada recomeça. */
export function noteReview(id, right, now = Date.now()) {
  if (!right) return noteWrong([id], now);
  const { [id]: past, ...rest } = read().review;
  const step = (past?.step ?? 0) + 1;
  save({ review: step < WAIT.length ? { ...rest, [id]: { due: now + WAIT[step] * DAY, step } } : rest });
}
/** Uma frase de escuta já respondida: true se a boa escolha foi encontrada. */
export const saveHeard = (key, right) => save({ heard: { ...read().heard, [key]: right || read().heard[key] === true } });
export const heardCount = (theme) => Object.entries(read().heard).filter(([k, right]) => right && k.startsWith(`${theme}-`)).length;

export const saveListening = (moduleId, seconds) => save({ audio: { ...read().audio, [moduleId]: seconds } });
export const saveNote = (moduleId, text) => save({ notes: { ...read().notes, [moduleId]: text } });

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
const MODULE = /^[me]\d{1,2}b?$/;
const QUESTION = /^[me]\d{1,2}b?-\d{1,3}$/;
const HEARD = /^[a-z0-9]{2,12}-\d{1,2}$/;
/** Junta dois objetos chave a chave, só com chaves e valores que o curso reconhece. */
function join(own, other, key, pick) {
  const out = { ...own };
  for (const [k, v] of Object.entries(isMap(other) ? other : {})) {
    const next = key.test(k) ? pick(out[k], v) : undefined;
    if (next !== undefined) out[k] = next;
  }
  return out;
}

/** O progresso deste aparelho com o de um ficheiro: fica o melhor quiz, e duas notas diferentes ficam as duas. */
export function merge(own, file) {
  const other = split(isMap(file) ? file : {});
  const most = (a, b) => Math.max(a ?? 0, count(b));
  const results = [...own.results, ...(Array.isArray(other.results) ? other.results : [])]
    .filter((r) => Number.isFinite(r?.at) && count(r.total) && r.right <= r.total).map(({ at, right, total }) => ({ at, right: count(right), total }));
  return {
    place: own.place ?? (MODULE.test(other.place) ? other.place : null),
    quiz: join(own.quiz, other.quiz, MODULE, (a, b) => {
      if (!isMap(b) || !count(b.total) || count(b.best) > b.total) return undefined;
      return { best: Math.max(a?.best ?? 0, count(b.best)), total: b.total, tries: Math.max(a?.tries ?? 0, count(b.tries)) };
    }),
    seenQuiz: join(own.seenQuiz, other.seenQuiz, QUESTION, most),
    seenExam: join(own.seenExam, other.seenExam, QUESTION, most),
    results: [...new Map(results.map((r) => [r.at, r])).values()].sort((a, b) => a.at - b.at).slice(-20),
    notes: join(own.notes, other.notes, MODULE, (a, b) => {
      if (typeof b !== 'string' || !b.trim()) return undefined;
      return !a?.trim() || b.includes(a) ? b.slice(0, 2500) : a.includes(b) ? a : `${a}\n\n${b}`.slice(0, 2500);
    }),
    audio: join(own.audio, other.audio, MODULE, (a, b) => (Number.isFinite(b) && b >= 0 ? a ?? b : undefined)),
    review: join(own.review, other.review, QUESTION, (a, b) => (a ? undefined : Number.isFinite(b?.due) ? { due: b.due, step: Math.min(count(b.step), WAIT.length - 1) } : undefined)),
    heard: join(own.heard, other.heard, HEARD, (a, b) => a === true || b === true),
  };
}

export function saveQuiz(moduleId, right, total) {
  const past = read().quiz[moduleId];
  const best = past ? Math.max(past.best, right) : right;
  save({ quiz: { ...read().quiz, [moduleId]: { best, total, tries: (past?.tries ?? 0) + 1 } } });
}
