// Sorteio e correção dos quizzes e do teste final. Sem DOM.
import { isPass, PASS } from './curso-progresso.js';
import { ALL, MODULES } from './curso-modulos.js';
import { TOPICS } from './curso-temas.js';

export const QUIZ_SIZE = 10;
export const EXAM_SIZE = 50;

// Pergunta: { id, module, topic, text, options, why }. options[0] é a certa; `order` diz como aparecem; topic é a secção da lição (1, 2…).
export const BANK = ALL.flatMap((m) => m.questions.map(([text, ...rest], i) => (
  { id: m.ids?.[i] ?? `${m.id}-${i}`, module: m.id, topic: TOPICS[m.id][i], text, options: rest.slice(0, 4), why: rest[4] })));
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

/** As perguntas falhadas que já é altura de repetir, das mais antigas para as mais recentes. */
export const dueReview = (review, now = Date.now()) => Object.entries(review).filter(([id, r]) => byId.has(id) && r.due <= now)
  .sort((a, b) => a[1].due - b[1].due).map(([id]) => id);
/** Uma ronda de revisão: até dez perguntas. */
export const drawReview = (ids) => paper(ids.slice(0, QUIZ_SIZE).map(question));

/** Secções de onde vieram estas perguntas, da que falhou mais vezes para a que falhou menos: [módulo, secção, vezes]. */
export function topicsOf(ids) {
  const count = new Map();
  for (const { module, topic } of ids.map(question)) count.set(`${module}/${topic}`, (count.get(`${module}/${topic}`) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).map(([key, n]) => {
    const [module, topic] = key.split('/');
    return [ALL.find((m) => m.id === module), Number(topic), n];
  });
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

/** O melhor teste final em que passou; entre iguais, o primeiro. Sem nenhum, undefined. */
export const bestPass = (results) => results.filter((r) => r.total === EXAM_SIZE && isPass(r.right, r.total))
  .reduce((best, r) => (!best || r.right > best.right ? r : best), undefined);
/** A nota de 0 a 20, como se escreve em português: "16,8". */
export const mark = ({ right, total }) => ((right * 20) / total).toLocaleString('pt-PT', { maximumFractionDigits: 1 });

/** Uma prova guardada só serve se todas as perguntas ainda existirem. */
export const validPaper = (items) => Array.isArray(items) && items.length > 0
  && items.every((x) => byId.has(x?.id) && Array.isArray(x.order) && [...x.order].sort().join() === '0,1,2,3');

export { isPass, PASS };
