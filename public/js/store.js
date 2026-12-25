// O que fica guardado no aparelho do terapeuta: as sessões e a entrada no painel.
import { cleanList } from './objects.js';
import { cleanPhrase } from './base.js';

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

export const allSessions = () =>
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => readSession(k.slice(PREFIX.length)))
    .filter((s) => s?.hostKey)
    .sort((a, b) => (b.savedAt ?? b.created) - (a.savedAt ?? a.created));

export const hostPath = (s) => `/sessao#${s.id}.t.${s.hostKey}`;
export const guestLink = (s) => `${location.origin}/sessao#${s.id}.c.${s.guestKey}`;
export const isExpired = (s) => parseInt(s.id.split('-')[1], 36) * 1000 < Date.now();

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
  save(id, note) { localStorage.setItem(PRACTICE, JSON.stringify({ ...this.all(), [id]: { doneAt: Date.now(), note } })); },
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
  save(id, patch) { localStorage.setItem(STUDY + id, JSON.stringify({ name: '', note: '', objects: [], ...this.get(id), ...patch, savedAt: Date.now() })); },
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

export async function createSession({ name = '', objects = [], guestCanMove = true } = {}) {
  const s = await ask('/api/sessoes');
  return saveSession(s.id, { ...s, name, objects, guestCanMove });
}

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function exportSession({ name, objects, guestCanMove }) {
  const day = new Date().toISOString().slice(0, 10);
  const slug = (name || 'sessao').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sessao';
  const data = { formato: FORMAT, versao: 1, nome: name, guardadoEm: new Date().toISOString(), clientePodeMover: guestCanMove !== false, representantes: objects };
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `constelacao-${slug}-${day}.json`);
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
  };
}
