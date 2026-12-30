// Sorteio e correção dos quizzes e do teste final. Sem DOM.
import { isPass, PASS } from './curso-progresso.js';
import { ALL, MODULES } from './curso-modulos.js';

export const QUIZ_SIZE = 10;
export const EXAM_SIZE = 50;

// Pergunta: { id, module, text, options, why }. options[0] é a certa; `order` diz como aparecem.
export const BANK = ALL.flatMap((m) => m.questions.map(([text, ...rest], i) => (
  { id: m.ids?.[i] ?? `${m.id}-${i}`, module: m.id, text, options: rest.slice(0, 4), why: rest[4] })));
/** Só estas podem sair no teste final. */
export const EXAM_BANK = BANK.filter((q) => MODULES.some((m) => m.id === q.module));
const byId = new Map(BANK.map((q) => [q.id, q]));
export const question = (id) => byId.get(id);

/** Inteiro ao acaso de 0 a n - 1, sem favorecer nenhum. */
function randomInt(n) {
  const limit = 2 ** 32 - (2 ** 32 % n);
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
}

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Ao acaso, mas primeiro as que este aluno viu menos vezes. */
const pick = (pool, n, seen) => shuffle(pool).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0)).slice(0, n);
const paper = (questions) => shuffle(questions).map((q) => ({ id: q.id, order: shuffle([0, 1, 2, 3]) }));

export const drawQuiz = (moduleId, seen = {}) => paper(pick(BANK.filter((q) => q.module === moduleId), QUIZ_SIZE, seen));

/** Cinquenta perguntas, repartidas por todos os módulos. As que sobram da divisão vão para módulos sorteados. */
export function drawExam(seen = {}) {
  const each = Math.floor(EXAM_SIZE / MODULES.length);
  const extra = new Set(shuffle(MODULES).slice(0, EXAM_SIZE % MODULES.length));
  return paper(MODULES.flatMap((m) => pick(BANK.filter((q) => q.module === m.id), each + (extra.has(m) ? 1 : 0), seen)));
}


/** `answers` guarda, por posição na prova, o índice original da opção escolhida (0 é a certa). */
export function grade(items, answers) {
  const byModule = Object.fromEntries(ALL.map((m) => [m.id, { right: 0, total: 0 }]));
  const wrong = [];
  items.forEach(({ id }, i) => {
    const m = byModule[question(id).module];
    m.total += 1;
    if (answers[i] === 0) m.right += 1;
    else wrong.push({ id, chosen: answers[i] ?? null });
  });
  const right = items.length - wrong.length;
  return { right, total: items.length, pass: isPass(right, items.length), byModule, wrong };
}

/** Uma prova guardada só serve se todas as perguntas ainda existirem. */
export const validPaper = (items) => Array.isArray(items) && items.length > 0
  && items.every((x) => byId.has(x?.id) && Array.isArray(x.order) && [...x.order].sort().join() === '0,1,2,3');

export { isPass, PASS };
