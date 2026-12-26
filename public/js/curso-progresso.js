// O progresso do aluno, só neste navegador.
const KEY = 'curso';
const EMPTY = { place: null, quiz: {}, seenQuiz: {}, seenExam: {}, exam: null, results: [] };
let memory = null;

export function read() {
  if (memory) return memory;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* sem armazenamento ou texto estragado */ }
  memory = { ...structuredClone(EMPTY), ...(saved && typeof saved === 'object' ? saved : {}) };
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

export function saveQuiz(moduleId, right, total) {
  const past = read().quiz[moduleId];
  const best = past ? Math.max(past.best, right) : right;
  save({ quiz: { ...read().quiz, [moduleId]: { best, total, tries: (past?.tries ?? 0) + 1 } } });
}
