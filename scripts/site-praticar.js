// Gera em site-praticar/ a versão só de prática, para o GitHub Pages: ficheiros estáticos, sem servidor.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const MODULES = join(ROOT, 'node_modules');

const PAGES = { 'praticar.html': 'index.html', 'sessao.html': 'sessao.html', 'frases.html': 'frases.html', 'guia.html': 'guia.html', 'curso.html': 'curso.html' };
const SESSIONS = 'https://constelacoes.onrender.com/';
// Sem servidor nem chamada: estes módulos não chegam à versão de prática.
const REPLACED = {
  'site.js': `export const PRACTICE_ONLY = true;
export const PATHS = { panel: './', session: 'sessao.html', practice: './' };
`,
  'net.js': 'export const connect = () => { throw new Error(\'Sem servidor nesta versão\'); };\n',
  'call.js': 'const none = () => {};\nexport const createCall = () => ({ setTrack: none, setIce: none, setPeer: none, receive: none, setGroup: none, stop: none });\n',
  'media.js': 'export const createMedia = () => ({ preview: null, track: () => null, has: () => false, turnOn: async () => false, turnOff() {}, stop() {} });\n',
};
const CSP = "default-src 'self'; connect-src 'self'; img-src 'self' blob: data:; base-uri 'none'; form-action 'self'";

function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`Não encontrei: ${from}`);
  return text.replaceAll(from, to);
}

function page(name, html) {
  let out = html.replace(/(href|src)="\/(js|css|img)\//g, '$1="$2/').replaceAll('href="/"', 'href="./"')
    .replaceAll('href="/praticar"', 'href="./"').replaceAll('href="/guia"', 'href="guia.html"');
  out = swap(out, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
  const back = '<a href="/painel" class="plain">Voltar ao painel</a>';
  if (name === 'praticar.html') {
    out = swap(out, back, '<a href="frases.html" class="plain">Frases e soluções</a>');
    out = swap(out, '<section>\n    <h2>Tutorial</h2>', `<section>
    <h2>Curso de introdução</h2>
    <p class="lead">Dez módulos sobre constelações familiares, com um quiz em cada um e um teste final de 50 perguntas. Há mais dois módulos opcionais: a história de Portugal nas famílias, e organizações.</p>
    <p><a href="curso.html" class="primary">Abrir o curso</a></p>
  </section>
  <section>
    <h2>Tutorial</h2>`);
    out = swap(out, '<div id="cases"></div>', `<div id="cases"></div>
  <section>
    <h2>Trabalhar com clientes</h2>
    <p class="lead">Este site é só para aprender e praticar. As sessões com clientes, com áudio e vídeo, fazem-se noutro site.</p>
    <p><a href="${SESSIONS}">Abrir o site das sessões</a></p>
  </section>`);
  }
  if (name === 'frases.html') out = swap(out, back, '<a href="./" class="plain">Voltar à prática</a>');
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
