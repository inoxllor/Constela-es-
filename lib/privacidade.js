// O texto da página de privacidade. O de origem está em public/privacidade.html, entre as duas marcas;
// o que o terapeuta escrever em /agenda fica na base de dados e toma o lugar dele.
import { readFile } from 'node:fs/promises';
import { ZONE } from './agenda.js';

const FILE = new URL('../public/privacidade.html', import.meta.url);
const PART = /(<!-- texto -->)[\s\S]*?(\s*<!-- fim do texto -->)/;
const DATE = /Última atualização: [^<]*/;
const MAX = 40000;

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const unescape = (s) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
const inline = (s) => escape(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, '<a href="$2" rel="noopener">$1</a>');

/** `## título`, `- ponto de lista`, `**negrito**` e `[texto](https://…)`. Tudo o resto é texto simples. */
export function toHtml(text) {
  const out = [];
  let list = [];
  const close = () => { if (list.length) out.push(`<ul>\n${list.map((l) => `    <li>${l}</li>`).join('\n')}\n  </ul>`); list = []; };
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (/^[-•*] /.test(line)) { list.push(inline(line.slice(2).trim())); continue; }
    close();
    out.push(line.startsWith('## ') ? `<h2>${inline(line.slice(3).trim())}</h2>` : `<p>${inline(line)}</p>`);
  }
  close();
  return out.map((l) => `  ${l}`).join('\n');
}

/** O caminho inverso, só para o HTML simples da própria página. */
export const toText = (html) => unescape(html
  .replace(/\s*<h2>(.*?)<\/h2>/g, '\n\n## $1').replace(/\s*<li>(.*?)<\/li>/g, '\n- $1').replace(/\s*<p>(.*?)<\/p>/g, '\n\n$1').replace(/\s*<\/?ul>/g, '\n')
  .replace(/<strong>(.*?)<\/strong>/g, '**$1**').replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g, '[$2]($1)'))
  .replace(/\n{3,}/g, '\n\n').trim();

const clean = (raw) => raw.replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export function createPrivacy({ store, now = Date.now }) {
  // Se a base falhar, vale o último texto lido e não o de origem, que pode já não estar certo.
  let last = null;
  const origin = (html) => toText(PART.exec(html)[0].replace(/<!--.*?-->/g, ''));
  const fail = (message) => Object.assign(new Error(message), { status: 400 });

  async function settings() {
    const saved = await store.privacy();
    return saved ? { text: saved.text, at: saved.at, changed: true } : { text: origin(await readFile(FILE, 'utf8')), at: null, changed: false };
  }
  return {
    settings,
    async save({ text, restore }) {
      if (restore === true) await store.setPrivacy(null);
      else {
        const next = clean(typeof text === 'string' ? text : '');
        if (!next) throw fail('O texto está vazio. Para voltar ao de origem, use “Repor o texto de origem”.');
        if (next.length > MAX) throw fail('O texto é demasiado longo.');
        // Guardar sem mudar nada não muda a data.
        if (next !== (await settings()).text) await store.setPrivacy({ text: next, at: now() });
      }
      return settings();
    },
    async page() {
      const html = await readFile(FILE, 'utf8');
      try { last = await store.privacy(); } catch (err) { console.error('Texto da privacidade:', err.message); }
      if (!last) return html;
      const date = new Date(last.at).toLocaleDateString('pt-PT', { timeZone: ZONE, day: 'numeric', month: 'long', year: 'numeric' });
      return html.replace(DATE, `Última atualização: ${date}.`).replace(PART, (_, a, b) => `${a}\n${toHtml(last.text)}${b}`);
    },
  };
}
