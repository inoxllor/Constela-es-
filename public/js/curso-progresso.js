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

const EMPTY = { parts: 2, place: null, quiz: {}, seenQuiz: {}, seenExam: {}, exam: null, results: [], open: {}, notes: {}, audio: {} };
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

export const saveListening = (moduleId, seconds) => save({ audio: { ...read().audio, [moduleId]: seconds } });
export const saveNote = (moduleId, text) => save({ notes: { ...read().notes, [moduleId]: text } });

export function saveQuiz(moduleId, right, total) {
  const past = read().quiz[moduleId];
  const best = past ? Math.max(past.best, right) : right;
  save({ quiz: { ...read().quiz, [moduleId]: { best, total, tries: (past?.tries ?? 0) + 1 } } });
}
