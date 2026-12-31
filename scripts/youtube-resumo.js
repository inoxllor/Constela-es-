// Resumo semanal do canal do YouTube, sem IA. Corre no GitHub (resumo-youtube.yml) e publica uma issue.
// Sem chave, lê o feed público do canal (visualizações e gostos dos 15 vídeos mais recentes).
// Com YOUTUBE_API_KEY, lê todos os vídeos e também o número de comentários.
// O repositório é público: entram só totais, nunca o texto dos comentários nem quem os escreveu.
import { pathToFileURL } from 'node:url';

const CHANNEL = 'UC-iyAE2z_CRVJAC-PVUZKBQ';
const API = 'https://www.googleapis.com/youtube/v3/';
const STATE = /<!-- dados:(\{.*\}) -->/;
const ENTITIES = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&amp;': '&' };
const text = (s) => s.replace(/&(?:lt|gt|quot|#39|apos|amp);/g, (e) => ENTITIES[e]);

export function parseFeed(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, entry]) => {
    const get = (re) => entry.match(re)?.[1];
    return {
      id: get(/<yt:videoId>([\w-]+)</),
      title: text(get(/<title>([^<]*)</) ?? ''),
      views: Number(get(/<media:statistics views="(\d+)"/) ?? 0),
      likes: Number(get(/<media:starRating count="(\d+)"/) ?? 0),
    };
  }).filter((v) => v.id);
}

async function read(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  // O endereço leva a chave: nunca aparece no erro.
  if (!res.ok) throw new Error(`O YouTube respondeu ${res.status}`);
  return res;
}

async function fromApi(key) {
  const api = async (path, params) => (await read(`${API}${path}?${new URLSearchParams({ ...params, key })}`)).json();
  const ids = [];
  let pageToken = '';
  do {
    // A lista de envios do canal tem o mesmo id, com UU em vez de UC.
    const page = await api('playlistItems', { part: 'contentDetails', playlistId: CHANNEL.replace(/^UC/, 'UU'), maxResults: 50, ...(pageToken && { pageToken }) });
    ids.push(...page.items.map((i) => i.contentDetails.videoId));
    pageToken = page.nextPageToken;
  } while (pageToken);
  const videos = [];
  for (let i = 0; i < ids.length; i += 50) {
    const { items } = await api('videos', { part: 'snippet,statistics', id: ids.slice(i, i + 50).join() });
    videos.push(...items.map(({ id, snippet, statistics: s }) => ({
      id, title: snippet.title, views: Number(s.viewCount ?? 0), likes: Number(s.likeCount ?? 0), comments: Number(s.commentCount ?? 0),
    })));
  }
  return videos;
}

/** Os números da semana anterior, guardados num comentário invisível da última issue. */
export const previous = (body) => JSON.parse(body?.match(STATE)?.[1] ?? 'null');

export function report(videos, before) {
  const withComments = videos.some((v) => v.comments !== undefined);
  const gain = (v, field) => v[field] - (before?.[v.id]?.[field] ?? 0);
  const plus = (n) => (n > 0 ? `+${n}` : String(n));
  const sum = (list, f) => list.reduce((n, v) => n + f(v), 0);
  const rows = [...videos].sort((a, b) => gain(b, 'views') - gain(a, 'views') || b.views - a.views);
  const cell = (s) => s.replace(/[\\|[\]<>@`*_]/g, '\\$&');
  // Um vídeo que não tinha comentários contados (sem chave) não conta como novidade.
  const fresh = withComments && before ? rows.filter((v) => before[v.id]?.comments !== undefined ? gain(v, 'comments') > 0 : !before[v.id] && v.comments > 0) : [];

  const total = sum(videos, (v) => v.views);
  const lines = [before
    ? `**${plus(sum(videos, (v) => gain(v, 'views')))} visualizações desde o último resumo**, ${total} no total destes ${videos.length} vídeos.`
    : `**${total} visualizações** no total destes ${videos.length} vídeos. É o primeiro resumo: a comparação começa no próximo.`];
  if (fresh.length) lines.push('', 'Comentários novos para ler e responder:', ...fresh.map((v) => `- [${cell(v.title)}](https://youtu.be/${v.id}): ${plus(before[v.id] ? gain(v, 'comments') : v.comments)}`));
  else if (withComments && before) lines.push('', 'Sem comentários novos.');
  else if (!withComments) lines.push('', 'Comentários: ver no [YouTube Studio](https://studio.youtube.com/).');
  const head = ['Vídeo', ...(before ? ['Novas'] : []), 'Visualizações', 'Gostos', ...(withComments ? ['Comentários'] : [])];
  lines.push('', `| ${head.join(' | ')} |`, `|${head.map((_, i) => (i ? '---:|' : '---|')).join('')}`);
  for (const v of rows) {
    lines.push(`| ${[`[${cell(v.title)}](https://youtu.be/${v.id})`, ...(before ? [plus(gain(v, 'views'))] : []), v.views, v.likes, ...(withComments ? [v.comments] : [])].join(' | ')} |`);
  }
  // Os vídeos que já saíram do feed guardam os últimos números, para não voltarem a contar como novos.
  const state = { ...before, ...Object.fromEntries(videos.map(({ id, views, likes, comments }) => [id, { views, likes, comments }])) };
  lines.push('', `<!-- dados:${JSON.stringify(state)} -->`);
  return lines.join('\n');
}

async function main() {
  const { YOUTUBE_API_KEY: key, GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_OWNER: owner } = process.env;
  const github = async (path, options = {}) => {
    const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, { ...options, headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`O GitHub respondeu ${res.status}`);
    return res.json();
  };
  const videos = key ? await fromApi(key) : parseFeed(await (await read(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`)).text());
  if (!videos.length) throw new Error('O YouTube não devolveu vídeos');
  if (process.argv.includes('--ensaio')) return console.log(report(videos, null));

  // Só conta o que o próprio programa escreveu: num repositório público, qualquer pessoa pode abrir uma issue.
  const old = await github('issues?labels=resumo-youtube&state=all&creator=github-actions%5Bbot%5D&per_page=20');
  const last = old.find((i) => i.user.login === 'github-actions[bot]' && STATE.test(i.body ?? ''));
  const date = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeZone: 'Europe/Lisbon' }).format(new Date());
  const issue = await github('issues', { method: 'POST', body: JSON.stringify({
    title: `YouTube: resumo de ${date}`, body: report(videos, previous(last?.body)), labels: ['resumo-youtube'], assignees: [owner],
  }) });
  for (const i of old.filter((o) => o.state === 'open' && o.user.login === 'github-actions[bot]')) await github(`issues/${i.number}`, { method: 'PATCH', body: '{"state":"closed"}' });
  console.log(issue.html_url);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
