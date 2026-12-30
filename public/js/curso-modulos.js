// Os módulos do curso, pela ordem em que se estudam. Cada um traz a lição e as suas perguntas.
import m1 from './curso-m1.js';
import m2 from './curso-m2.js';
import m3 from './curso-m3.js';
import m4 from './curso-m4.js';
import m5 from './curso-m5.js';
import m6 from './curso-m6.js';
import m7 from './curso-m7.js';
import m7b from './curso-m7b.js';
import m8 from './curso-m8.js';
import m9 from './curso-m9.js';
import m10 from './curso-m10.js';
import e1 from './curso-e1.js';
import e2 from './curso-e2.js';

export const MODULES = [m1, m2, m3, m4, m5, m6, m7, m7b, m8, m9, m10];
/** Módulos opcionais: têm lição e quiz próprios, mas não contam para o teste final. */
export const EXTRAS = [e1, e2];
export const ALL = [...MODULES, ...EXTRAS];
/** "Módulo 3" ou "Módulo opcional 1". */
export const label = (m) => (EXTRAS.includes(m) ? `Módulo opcional ${EXTRAS.indexOf(m) + 1}` : `Módulo ${MODULES.indexOf(m) + 1}`);
