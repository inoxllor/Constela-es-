// Gera em site-praticar/ a versão só de prática, para o GitHub Pages: ficheiros estáticos, sem servidor.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import m8 from '../public/js/curso-m8.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const MODULES = join(ROOT, 'node_modules');

const PAGES = { 'praticar.html': 'index.html', 'casos.html': 'casos.html', 'sessao.html': 'sessao.html', 'frases.html': 'frases.html', 'guia.html': 'guia.html', 'curso.html': 'curso.html' };
const SESSIONS = 'https://constelacoes.onrender.com/';
// Sem servidor nem chamada: estes módulos não chegam à versão de prática.
const REPLACED = {
  'site.js': `export const PRACTICE_ONLY = true;
export const PATHS = { panel: './', session: 'sessao.html', practice: './', cases: 'casos.html', course: 'curso.html' };
`,
  'net.js': 'export const connect = () => { throw new Error(\'Sem servidor nesta versão\'); };\n',
  'call.js': 'const none = () => {};\nexport const createCall = () => ({ setTrack: none, setIce: none, setPeer: none, receive: none, setGroup: none, stop: none });\n',
  'media.js': 'export const createMedia = () => ({ preview: null, track: () => null, has: () => false, refused: () => false, turnOn: async () => false, turnOff() {}, stop() {} });\n',
};
const MENU = [['./', 'Início', 'praticar.html'], ['curso.html', 'Curso'], ['casos.html', 'Casos'], ['frases.html', 'Frases'], ['guia.html', 'Guia']];
/** O mesmo menu em todas as páginas, com a página atual marcada. */
const menu = (name) => `<nav class="menu" aria-label="Site">${MENU.map(([href, text, from = href]) => `<a href="${href}" class="plain"${from === name ? ' aria-current="page"' : ''}>${text}</a>`).join('')}</nav>`;
const CSP = "default-src 'self'; connect-src 'self'; img-src 'self' blob: data:; base-uri 'none'; form-action 'self'";

function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`Não encontrei: ${from}`);
  return text.replaceAll(from, to);
}

function page(name, html) {
  let out = html.replace(/(href|src)="\/(js|css|img)\//g, '$1="$2/').replaceAll('href="/"', 'href="./"')
    .replaceAll('href="/praticar"', 'href="./"').replaceAll('href="/guia"', 'href="guia.html"').replaceAll('href="/casos"', 'href="casos.html"')
    .replaceAll('href="/privacidade"', `href="${SESSIONS}privacidade"`);
  out = swap(out, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
  if (name !== 'sessao.html') {
    if (!/<nav class="menu"/.test(out)) throw new Error(`Sem menu em ${name}`);
    out = out.replace(/<nav class="menu"[\s\S]*?<\/nav>/, menu(name));
  }
  if (name === 'praticar.html') {
    const end = '  <p class="help">Todos os casos';
    const listening = m8.sections.findIndex(([, blocks]) => blocks.some((b) => b.hear)) + 1;
    out = swap(out, end, `  <section>
    <h2>Treinar a escuta</h2>
    <p class="lead">Cinco frases de clientes. Para cada uma, escolha o que respondia e veja porquê.</p>
    <p><a href="curso.html#m8/${listening}">Abrir o exercício</a></p>
  </section>
  <section>
    <h2>Trabalhar com clientes</h2>
    <p class="lead">Este site é só para aprender e praticar. As sessões com clientes, com áudio e vídeo, fazem-se noutro site.</p>
    <p><a href="${SESSIONS}">Abrir o site das sessões</a></p>
  </section>
${end}`);
  }
  if (/(href|src)="\//.test(out)) throw new Error(`Endereço absoluto em ${name}`);
  return out;
}

export async function build(out) {
  await rm(out, { recursive: true, force: true });
  const write = async (path, text) => {
    await mkdir(dirname(join(out, path)), { recursive: true });
    await writeFile(join(out, path), text);
  };
  const scripts = new Set();
  const styles = new Set();
  for (const [from, to] of Object.entries(PAGES)) {
    const html = page(from, await readFile(join(PUBLIC, from), 'utf8'));
    for (const [, f] of html.matchAll(/src="js\/([^"]+)"/g)) scripts.add(f);
    for (const [, f] of html.matchAll(/href="css\/([^"]+)"/g)) styles.add(f);
    await write(to, html);
  }
  // Só os módulos de que estas páginas precisam. Um Set aceita novos durante o ciclo.
  for (const f of scripts) {
    const js = REPLACED[f] ?? await readFile(join(PUBLIC, 'js', f), 'utf8');
    for (const [, dep] of js.matchAll(/from '\.\/([^']+)'/g)) scripts.add(dep);
    await write(`js/${f}`, js.replaceAll("'/vendor/", "'../vendor/"));
  }
  // O curso reparte o texto por muitos módulos: pedi-los todos à cabeça poupa várias voltas à rede.
  const needed = new Set(['curso.js']);
  for (const f of needed) for (const [, dep] of (await readFile(join(out, 'js', f), 'utf8')).matchAll(/from '\.\/([^']+)'/g)) needed.add(dep);
  const course = await readFile(join(out, 'curso.html'), 'utf8');
  await write('curso.html', swap(course, '<script type="module"', `${[...needed].map((f) => `<link rel="modulepreload" href="js/${f}">`).join('\n')}\n<script type="module"`));
  for (const f of styles) {
    const css = await readFile(join(PUBLIC, 'css', f), 'utf8');
    for (const [, family, font] of css.matchAll(/url\('\/vendor\/([^/]+)\/([^']+)'\)/g)) {
      await cp(join(MODULES, '@fontsource', family, 'files', font), join(out, 'vendor', family, font));
      await cp(join(MODULES, '@fontsource', family, 'LICENSE'), join(out, 'vendor', family, 'LICENSE'));
    }
    await write(`css/${f}`, css.replaceAll("url('/vendor/", "url('../vendor/"));
  }
  for (const f of ['three.module.js', 'three.core.js']) await cp(join(MODULES, 'three/build', f), join(out, 'vendor/three', f));
  await cp(join(MODULES, 'three/LICENSE'), join(out, 'vendor/three/LICENSE'));
  await cp(join(PUBLIC, 'audio'), join(out, 'audio'), { recursive: true });
  await cp(join(PUBLIC, 'img/icone.svg'), join(out, 'img/icone.svg'));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await build(join(ROOT, 'site-praticar'));
