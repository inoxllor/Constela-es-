// O site de prática sem rede. A montagem (site-praticar.js) junta em cima VERSION, FILES e AUDIO.
/* global VERSION, FILES, AUDIO */
const SITE = `site-${VERSION}`;
const PATIENCE = 4000;
const here = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SITE).then((c) => c.addAll(FILES.map((f) => new Request(here(f), { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('site-') && name !== SITE) await caches.delete(name);
    // Um áudio guardado que entretanto mudou no site deixa de servir.
    const box = await caches.open('audio');
    for (const request of await box.keys()) {
      const body = await (await box.match(request)).arrayBuffer();
      const mark = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
      if (AUDIO[request.url.slice(self.registration.scope.length)] !== mark) await box.delete(request);
    }
    await self.clients.claim();
  })());
});

/** O áudio guardado, inteiro ou só a parte que o leitor pede: sem isso não se avança nem se retoma. */
async function sound(request) {
  const kept = await (await caches.open('audio')).match(request.url);
  if (!kept) return fetch(request);
  const part = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!part) return kept;
  const body = await kept.blob();
  const [from, to] = [Number(part[1]), Math.min(part[2] ? Number(part[2]) : Infinity, body.size - 1)];
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.size}` } });
  return new Response(body.slice(from, to + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${body.size}` } });
}

/** Primeiro a rede, para o site estar sempre atual. Sem ela, ou se demorar, a cópia guardada. */
async function page(request) {
  const kept = await (await caches.open(SITE)).match(request, { ignoreSearch: true });
  if (!kept) return fetch(request);
  const late = new Promise((ok) => { setTimeout(ok, PATIENCE, kept); });
  return Promise.race([fetch(request).catch(() => kept), late]);
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(new URL(e.request.url).pathname.endsWith('.mp3') ? sound(e.request) : page(e.request));
});
