// Gera em site-praticar/ a versão só de prática, para o GitHub Pages: ficheiros estáticos, sem servidor.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LISTENING } from '../public/js/curso-escuta-frases.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const MODULES = join(ROOT, 'node_modules');

const PAGES = { 'praticar.html': 'index.html', 'casos.html': 'casos.html', 'sessao.html': 'sessao.html', 'frases.html': 'frases.html', 'guia.html': 'guia.html', 'curso.html': 'curso.html' };
const SITE = 'https://inoxllor.github.io/Constela-es-/';
const SESSIONS = 'https://constelacoes.onrender.com/';
// Os vídeos de O Lugar de Cada Um, o autor do site.
const CHANNEL = 'https://www.youtube.com/playlist?list=PLKBg8QlYtCy4';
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
// Prova ao Google Search Console de que o site é do dono do repositório. É pública e tem de continuar no site.
const GOOGLE = 'googleedf170944d6acc1e.html';
// As páginas que os motores de busca podem mostrar: todas menos o campo, que pede para ficar de fora.
const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(PAGES).filter((f) => f !== 'sessao.html').map((f) => `  <url><loc>${SITE}${f === 'index.html' ? '' : f}</loc></url>`).join('\n')}
</urlset>
`;
const CSP = "default-src 'self'; connect-src 'self'; img-src 'self' blob: data:; base-uri 'none'; form-action 'self'";

const mark = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

/** O que aparece quando se partilha a ligação, e o que permite instalar o site. */
function head(name, html) {
  const title = /<title>([^<]+)<\/title>/.exec(html)[1].split(' · ')[0];
  const text = /<meta name="description" content="([^"]+)"/.exec(html)?.[1] ?? 'Curso de introdução, casos inventados e um campo virtual para praticar constelações familiares.';
  const meta = { type: 'website', locale: 'pt_PT', site_name: 'Constelações', url: `${SITE}${PAGES[name] === 'index.html' ? '' : PAGES[name]}`, title, description: text,
    image: `${SITE}img/partilha-pratica.jpg`, 'image:width': 1200, 'image:height': 630, 'image:alt': 'Um campo com quatro representantes de uma família' };
  return `${Object.entries(meta).map(([k, v]) => `<meta property="og:${k}" content="${v}">`).join('\n')}
<meta name="author" content="O Lugar de Cada Um">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="site.webmanifest">
<link rel="apple-touch-icon" href="img/icone-180.png">
<script type="module" src="js/instalar.js"></script>
</head>`;
}
const MANIFEST = {
  name: 'Constelações · Aprender e praticar', short_name: 'Constelações', lang: 'pt-PT', description: 'Curso, casos e campo virtual para estudar constelações familiares.',
  start_url: './', scope: './', display: 'standalone', background_color: '#d5ded6', theme_color: '#d5ded6',
  icons: [{ src: 'img/icone-192.png', sizes: '192x192', type: 'image/png' }, { src: 'img/icone-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'img/icone-cheio-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
};
/** O GitHub Pages mostra-a em qualquer endereço errado: as ligações têm de ser completas. */
const LOST = `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#d5ded6">
<title>Página não encontrada · Constelações</title>
<link rel="icon" href="${SITE}img/icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="${SITE}css/base.css">
<link rel="stylesheet" href="${SITE}css/painel.css">
</head>
<body>
<header class="top"><a href="${SITE}" class="brand"><img src="${SITE}img/icone.svg" alt="" width="32" height="32">Constelações</a></header>
<main class="reading">
  <h1>Esta página não existe</h1>
  <p>A ligação pode estar incompleta ou ter mudado de lugar. O que guardou neste navegador continua cá.</p>
  <p><a href="${SITE}" class="primary">Ir para o início</a></p>
  <p class="buttons"><a href="${SITE}curso.html" class="plain">Abrir o curso</a><a href="${SITE}casos.html" class="plain">Ver os casos</a></p>
</main>
</body>
</html>
`;

function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`Não encontrei: ${from}`);
  return text.replaceAll(from, to);
}

function page(name, html) {
  let out = html.replace(/(href|src)="\/(js|css|img)\//g, '$1="$2/').replaceAll('href="/"', 'href="./"')
    .replaceAll('href="/praticar"', 'href="./"').replaceAll('href="/guia"', 'href="guia.html"').replaceAll('href="/casos"', 'href="casos.html"')
    .replaceAll('href="/privacidade"', `href="${SESSIONS}privacidade"`);
  out = swap(out, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
  // As páginas podem trazer a apresentação do site das sessões: aqui vale a da prática.
  out = swap(out.replace(/<meta (property="og:|name="twitter:)[^\n]*\n/g, ''), '</head>', head(name, html));
  if (name !== 'sessao.html') {
    // Aqui as páginas são públicas e podem aparecer nas pesquisas. No site das sessões pedem conta.
    out = out.replace('<meta name="robots" content="noindex">\n', '');
    if (!/<nav class="menu"/.test(out)) throw new Error(`Sem menu em ${name}`);
    out = out.replace(/<nav class="menu"[\s\S]*?<\/nav>/, menu(name));
  }
  if (name === 'guia.html') {
    // Quem só pratica não tem painel, convites nem grupo.
    out = out.replace(/ *<(li|p)([^>]*) data-sessoes>.*\n/g, '');
    out = swap(out, 'Um guia para o terapeuta que vai trabalhar à distância. É uma ordem possível: adapte-a à sua formação e a cada pessoa.',
      `Como decorre uma sessão à distância, para saber o que está a treinar. Para usar o site das sessões com clientes, leia o <a href="${SESSIONS}guia">guia completo</a>.`);
  }
  if (name === 'praticar.html') {
    // Só aqui: no site das sessões, a prática é para terapeutas com conta.
    const go = '<div id="start">';
    out = swap(out, go, `<p class="free">Gratuito e sem conta. Por <a href="${CHANNEL}" rel="noopener">O Lugar de Cada Um</a>.</p>\n      ${go}`);
    const doors = '  </ul>\n  <section id="tutorial">';
    out = swap(out, doors, `    <li><a href="curso.html#escuta"><strong>Escutar</strong><span>${Object.values(LISTENING).flat().length} frases de clientes, em ${Object.keys(LISTENING).length} temas. Escolha o que respondia e veja porquê.</span></a></li>
${doors}`);
    const end = '  </div>\n  <p class="help">Todos os casos';
    out = swap(out, end, `  <details id="offline">
    <summary>Usar sem rede</summary>
    <p class="lead">Depois da primeira visita, o curso, os casos e o campo abrem mesmo sem internet. O áudio guarda-se em cada módulo.</p>
    <p><button type="button" id="install" class="primary" hidden>Instalar neste aparelho</button></p>
    <p id="installHelp" class="help">Para ter um ícone no telemóvel, abra o menu do navegador e escolha “Instalar” ou “Adicionar ao ecrã principal”. No iPhone, a cópia instalada tem o seu próprio progresso.</p>
  </details>
  <details>
    <summary>Trabalhar com clientes</summary>
    <p class="lead">Este site é só para aprender e praticar. As sessões com clientes, com áudio e vídeo, fazem-se noutro site.</p>
    <p><a href="${SESSIONS}">Abrir o site das sessões</a></p>
  </details>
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
  for (const f of ['icone.svg', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-cheio-512.png', 'partilha-pratica.jpg', 'entrada-1.jpg', 'entrada-2.jpg', 'entrada-3.jpg']) await cp(join(PUBLIC, 'img', f), join(out, 'img', f));
  await write('404.html', LOST);
  await write(GOOGLE, `google-site-verification: ${GOOGLE}`);
  await write('sitemap.xml', SITEMAP);
  await write('site.webmanifest', JSON.stringify(MANIFEST));

  // Tudo o que as páginas usam fica guardado no aparelho. O áudio pesa muito: só o que cada pessoa escolher.
  const files = (await readdir(out, { recursive: true, withFileTypes: true })).filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(out.length).replaceAll('\\', '/').replace(/^\//, '')).sort();
  const marks = Object.fromEntries(await Promise.all(files.map(async (f) => [f, mark(await readFile(join(out, f)))])));
  const isAudio = (f) => f.endsWith('.mp3');
  const kept = files.filter((f) => !isAudio(f) && !/LICENSE|partilha-|^404|^google|^sitemap/.test(f));
  await write('sw.js', `const VERSION = '${mark(JSON.stringify(marks))}';
const FILES = ${JSON.stringify(['./', ...kept])};
const AUDIO = ${JSON.stringify(Object.fromEntries(files.filter(isAudio).map((f) => [f, marks[f]])))};
${await readFile(join(ROOT, 'scripts/sem-rede.js'), 'utf8')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await build(join(ROOT, 'site-praticar'));
