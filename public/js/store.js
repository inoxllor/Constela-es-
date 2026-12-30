// O que fica guardado no aparelho do terapeuta: as sessões e a entrada no painel.
import { cleanList } from './objects.js';
import { cleanPhrase } from './base.js';
import { KEEP_MS } from './shared.js';

const PREFIX = 'constelacao:';
const TOKEN = 'terapeuta';
const FORMAT = 'constelacoes-sessao';

export const token = {
  get: () => localStorage.getItem(TOKEN),
  set: (v) => localStorage.setItem(TOKEN, v),
  clear: () => localStorage.removeItem(TOKEN),
};

export function readSession(id) {
  try { return JSON.parse(localStorage.getItem(PREFIX + id)); } catch { return null; }
}
export function saveSession(id, patch) {
  const next = { created: Date.now(), name: '', objects: [], ...readSession(id), ...patch, id };
  localStorage.setItem(PREFIX + id, JSON.stringify(next));
  return next;
}
export const removeSession = (id) => localStorage.removeItem(PREFIX + id);

/** Apaga deste aparelho as sessões sem alterações há mais de 12 meses. */
export function forgetOldSessions(now = Date.now()) {
  for (const s of allSessions()) if (now - (s.savedAt ?? s.created) > KEEP_MS) removeSession(s.id);
}

export const allSessions = () =>
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => readSession(k.slice(PREFIX.length)))
    .filter((s) => s?.hostKey)
    .sort((a, b) => (b.savedAt ?? b.created) - (a.savedAt ?? a.created));

export const hostPath = (s) => `/sessao#${s.id}.t.${s.hostKey}`;
export const groupLink = (s) => `${location.origin}/sessao#${s.id}.g.${s.groupKey}`;
export const guestLink = (s) => `${location.origin}/sessao#${s.id}.c.${s.guestKey}`;
export const isExpired = (s) => parseInt(s.id.split('-')[1], 36) * 1000 < Date.now();

const NAME = 'nome:';
/** O nome com que se entrou da última vez, por papel. Fica só neste aparelho. */
export const lastName = {
  get: (role) => { try { return localStorage.getItem(NAME + role) ?? ''; } catch { return ''; } },
  set: (role, name) => { try { localStorage.setItem(NAME + role, name); } catch { /* sem armazenamento */ } },
};

const PHRASES = 'frases';
const PHRASES_FORMAT = 'constelacoes-frases';

/** Frases escritas pelo terapeuta. */
export const phrases = {
  all() {
    try { return (JSON.parse(localStorage.getItem(PHRASES)) ?? []).map(cleanPhrase).filter(Boolean); } catch { return []; }
  },
  write(list) { localStorage.setItem(PHRASES, JSON.stringify(list.slice(0, 2000))); },
  save(raw) {
    const p = cleanPhrase(raw);
    if (!p) return null;
    const list = this.all();
    const i = list.findIndex((x) => x.id === p.id);
    if (i < 0) list.push(p);
    else list[i] = p;
    this.write(list);
    return p;
  },
  remove(id) { this.write(this.all().filter((p) => p.id !== id)); },
  export() {
    const data = { formato: PHRASES_FORMAT, versao: 1, frases: this.all() };
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `frases-${new Date().toISOString().slice(0, 10)}.json`);
  },
  /** Junta as frases do ficheiro às que já existem. */
  async import(file) {
    let data;
    try { data = file.size < 2e6 ? JSON.parse(await file.text()) : null; } catch { /* tratado a seguir */ }
    if (data?.formato !== PHRASES_FORMAT || !Array.isArray(data.frases)) throw new Error('Este ficheiro não tem frases guardadas aqui. Escolha o ficheiro que exportou nesta página.');
    const merged = new Map(this.all().map((p) => [p.id, p]));
    const incoming = data.frases.map(cleanPhrase).filter(Boolean);
    for (const p of incoming) merged.set(p.id, p);
    this.write([...merged.values()]);
    return incoming.length;
  },
};

const PRACTICE = 'pratica';
/** Casos já praticados e as notas de cada um. */
export const practice = {
  all() {
    try { return JSON.parse(localStorage.getItem(PRACTICE)) ?? {}; } catch { return {}; }
  },
  write(all) { localStorage.setItem(PRACTICE, JSON.stringify(all)); },
  save(id, note) { this.write({ ...this.all(), [id]: { doneAt: Date.now(), note } }); },
};

const QUIET = 'silencio';
/** Modo silencioso: as vozes esperam e as sugestões só aparecem a pedido. */
export const quietMode = {
  get: () => localStorage.getItem(QUIET) === '1',
  set: (on) => { if (on) localStorage.setItem(QUIET, '1'); else localStorage.removeItem(QUIET); },
};

const STUDY = 'estudo:';
/** Campos livres do modo Praticar: nome, nota e representantes. */
export const studies = {
  get(id) {
    try {
      const s = JSON.parse(localStorage.getItem(STUDY + id));
      return s && { ...s, id, objects: cleanList(s.objects) };
    } catch { return null; }
  },
  save(id, patch, savedAt = Date.now()) { localStorage.setItem(STUDY + id, JSON.stringify({ name: '', note: '', objects: [], ...this.get(id), ...patch, savedAt })); },
  remove(id) { localStorage.removeItem(STUDY + id); },
  all() {
    return Object.keys(localStorage).filter((k) => k.startsWith(STUDY)).map((k) => this.get(k.slice(STUDY.length)))
      .filter(Boolean).sort((a, b) => b.savedAt - a.savedAt);
  },
};

/** Pedido ao servidor em nome do terapeuta. */
export async function ask(path, body = {}) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, token: token.get() }),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}

export async function createSession({ name = '', objects = [], guestCanMove = true, first = null } = {}) {
  const s = await ask('/api/sessoes');
  return saveSession(s.id, { ...s, name, objects, guestCanMove, first });
}

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const fileName = (name, fallback) => {
  const slug = (name || fallback).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback;
  return `${slug}-${new Date().toISOString().slice(0, 10)}`;
};
const saveJson = (data, name) => download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${name}.json`);

export function exportSession({ name, objects, guestCanMove, first }) {
  const data = { formato: FORMAT, versao: 1, nome: name, guardadoEm: new Date().toISOString(), clientePodeMover: guestCanMove !== false, representantes: objects, ...(first ? { inicial: first } : {}) };
  saveJson(data, `constelacao-${fileName(name, 'sessao')}`);
}

const STUDY_FORMAT = 'constelacoes-estudo';
/** Um estudo num ficheiro, para quem acompanha o aluno o abrir, comentar e devolver. */
export function exportStudy({ id, name, note, comment, objects, first }) {
  saveJson({ formato: STUDY_FORMAT, versao: 1, id, nome: name, nota: note, comentario: comment ?? '', representantes: objects, ...(first ? { inicial: first } : {}) }, `estudo-${fileName(name, 'estudo')}`);
}
/** Abre o estudo ao lado dos que já existem. O mesmo estudo, devolvido com comentário, só recebe o comentário. */
export async function importStudy(file) {
  let data;
  try { data = file.size < 1e6 ? JSON.parse(await file.text()) : null; } catch { /* tratado a seguir */ }
  if (data?.formato !== STUDY_FORMAT) throw new Error('Este ficheiro não é um estudo. Escolha o ficheiro .json exportado de um campo livre.');
  const text = (v, max) => String(v ?? '').slice(0, max);
  const id = /^e[a-z0-9]{4,20}$/.test(data.id) ? data.id : `e${Date.now().toString(36)}`;
  const comment = text(data.comentario, 2000);
  if (studies.get(id)) studies.save(id, comment ? { comment } : {});
  else {
    studies.save(id, {
      name: text(data.nome, 60), note: text(data.nota, 2000), comment,
      objects: cleanList(data.representantes), first: data.inicial ? cleanList(data.inicial) : null,
    });
  }
  return studies.get(id);
}

/** Lê um ficheiro exportado. Os links e autorizações nunca vão no ficheiro. */
export async function importSession(file) {
  let data;
  try { data = file.size < 1e6 ? JSON.parse(await file.text()) : null; } catch { /* tratado a seguir */ }
  if (data?.formato !== FORMAT) throw new Error('Este ficheiro não é uma sessão guardada aqui. Escolha o ficheiro .json que exportou.');
  return {
    name: String(data.nome ?? '').slice(0, 60),
    objects: cleanList(data.representantes),
    guestCanMove: data.clientePodeMover !== false,
    first: Array.isArray(data.inicial) ? cleanList(data.inicial) : null,
  };
}
