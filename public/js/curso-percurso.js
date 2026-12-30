// O percurso sugerido: em cada módulo, ler e fazer o quiz, um exercício e um caso.
import { CASES, THEMES } from './casos.js';
import { LISTENING } from './curso-escuta-frases.js';
import { heardCount } from './curso-progresso.js';
import { lessonById } from './licoes.js';
import { PATHS } from './site.js';

/** Exercício: um tutorial do campo, um tema de escuta ("escuta/pais") ou um caso em que se decide se convém parar. */
export const PATH = {
  m1: { exercise: 'licao-campo', case: 'triangulo' },
  m2: { exercise: 'licao-leitura', case: 'casal' },
  m3: { exercise: 'escuta/mudar', case: 'excluido' },
  m4: { exercise: 'escuta/perdas', case: 'substituicao' },
  m5: { exercise: 'escuta/pais', case: 'interrompido' },
  m6: { exercise: 'escuta/casal', case: 'anterior' },
  m7: { exercise: 'escuta/corpo', case: 'seguir' },
  m7b: { exercise: 'trauma', case: 'perguntar' },
  m8: { exercise: 'm8', case: 'naocontado' },
  m9: { exercise: 'escuta/trabalho', case: 'trabalho' },
  m10: { exercise: 'crise', case: 'violencia' },
};
/** Abre no campo e volta depois à lição. */
const play = (m, id) => `${PATHS.session}?curso=${m.id}/${m.sections.length + 1}#pratica.p.${id}`;
const caseById = (id) => CASES.find((c) => c.id === id);

function exercise(m, done) {
  const { exercise: id } = PATH[m.id];
  const name = 'Exercício';
  if (id.startsWith('escuta/')) {
    const theme = id.slice(7);
    if (!LISTENING[theme]) return null;
    const [n, total] = [heardCount(theme), LISTENING[theme].length];
    return { id, name, title: `Escuta, ${THEMES[theme].toLowerCase()}`, line: `${total} frases de clientes. Encontrou a boa resposta em ${n}.`, href: `#${id}`, done: n >= total };
  }
  if (id === m.id) {
    // As frases de escuta que estão dentro da própria lição.
    const at = m.sections.findIndex(([, blocks]) => blocks.some((b) => b.hear));
    const total = m.sections[at][1].filter((b) => b.hear).length;
    return { id, name, title: 'O que respondia?', line: `${total} frases de clientes, nesta lição.`, href: `#${id}/${at + 1}`, done: heardCount(id) >= total };
  }
  const { title, line } = lessonById(id) ?? caseById(id);
  return { id, name, title, line, href: play(m, id), done: Boolean(done[id]) };
}

/** Os três passos de um módulo. done são os casos e tutoriais já praticados. */
export function stepsOf(m, passed, done) {
  const c = caseById(PATH[m.id].case);
  return [{ id: m.id, name: 'Quiz', title: m.title, line: m.line, href: `#${m.id}`, done: passed }, exercise(m, done),
    { id: c.id, name: 'Caso', title: c.title, line: c.line, href: play(m, c.id), done: Boolean(done[c.id]) }].filter(Boolean);
}

/** O primeiro passo por fazer, a partir do módulo onde se está; se dali em diante está tudo feito, o primeiro que ficou para trás. */
export const nextStep = (all, from = 0) => [...all.slice(from), ...all.slice(0, from)].flat().find((s) => !s.done);
