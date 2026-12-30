// Tudo o que o aluno fez neste navegador, num ficheiro: serve para mudar de aparelho sem perder nada.
import { cleanPhrase } from './base.js';
import { merge, ORDER, read, save } from './curso-progresso.js';
import { cleanList } from './objects.js';
import { download, phrases, practice, studies } from './store.js';

const FORMAT = 'constelacoes-progresso';
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const at = (v) => (Number.isFinite(v) && v > 0 && v <= Date.now() ? v : 0);

export function exportProgress() {
  // Um teste a meio fica neste aparelho: levá-lo permitia continuá-lo em dois sítios.
  const { exam: _, open: __, ...course } = read();
  const data = { formato: FORMAT, versao: 1, guardadoEm: new Date().toISOString(), curso: course, pratica: practice.all(), estudos: studies.all(), frases: phrases.all() };
  download(new Blob([JSON.stringify(data)], { type: 'application/json' }), `progresso-constelacoes-${new Date().toISOString().slice(0, 10)}.json`);
}

/** Junta o ficheiro ao que já está neste aparelho. Nada do que cá está se perde. */
export async function importProgress(file) {
  let data;
  try { data = file.size < 2e7 ? JSON.parse(await file.text()) : null; } catch { /* tratado a seguir */ }
  if (data?.formato !== FORMAT || typeof data.curso !== 'object') throw new Error('Este ficheiro não tem o progresso do site. Escolha o ficheiro que guardou aqui, chamado “progresso-constelacoes”.');
  try {
    save(merge(read(), data.curso));
    const done = practice.all();
    for (const [id, p] of Object.entries(data.pratica ?? {})) {
      if (!/^[a-z-]{2,30}$/.test(id) || !at(p?.doneAt) || p.doneAt <= (done[id]?.doneAt ?? 0)) continue;
      done[id] = { doneAt: p.doneAt, note: text(p.note, 4000) || done[id]?.note || '' };
    }
    practice.write(done);
    for (const s of Array.isArray(data.estudos) ? data.estudos : []) {
      if (!/^e[a-z0-9]{4,20}$/.test(s?.id) || !at(s.savedAt) || s.savedAt <= (studies.get(s.id)?.savedAt ?? 0)) continue;
      studies.save(s.id, { name: text(s.name, 60), note: text(s.note, 2000), comment: text(s.comment, 2000), objects: cleanList(s.objects), first: Array.isArray(s.first) ? cleanList(s.first) : null }, s.savedAt);
    }
    const own = new Map(phrases.all().map((p) => [p.id, p]));
    for (const p of (Array.isArray(data.frases) ? data.frases : []).map(cleanPhrase).filter(Boolean)) if (!own.has(p.id)) own.set(p.id, p);
    if (own.size) phrases.write([...own.values()]);
  } catch { throw new Error('Este aparelho não tem espaço para guardar tudo. Apague estudos antigos e tente de novo.'); }
  const { quiz, notes } = read();
  return { quizzes: ORDER.filter((id) => quiz[id]).length, notes: Object.values(notes).filter(Boolean).length, cases: Object.keys(practice.all()).length, studies: studies.all().length };
}
