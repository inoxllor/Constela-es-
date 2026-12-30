const STUN = { urls: ['stun:stun.cloudflare.com:3478'] };
const REFRESH_MS = 6 * 60 * 60 * 1000;
const TTL_SECONDS = 48 * 60 * 60;

/**
 * Um único endereço inválido impede o navegador de criar a chamada, mesmo em redes que não precisam de TURN.
 * Por isso aceita os que vêm sem `turn:` e deixa de fora os que não se percebem.
 */
export function turnUrls(text) {
  return text.split(/[\s,;]+/).map((s) => s.replace(/^["']+|["']+$/g, '').replace(/^(turns?):\/\//i, '$1:')).filter(Boolean)
    .map((s) => (/^(turns?|stuns?):/i.test(s) ? s : `turn:${s}`))
    .filter((s) => {
      const ok = /^(turns?:(\[[\da-f:]+\]|[\w.-]+)(:\d{1,5})?(\?transport=(udp|tcp))?|stuns?:[\w.-]+(:\d{1,5})?)$/i.test(s);
      if (!ok) console.error('TURN_URLS: um endereço não é válido e ficou de fora.');
      return ok;
    });
}

/** Servidores que ajudam os dois aparelhos a encontrarem-se (STUN) ou a retransmitir (TURN). */
export function createIce(env, fetchFn = fetch) {
  let cached = null;

  return async function iceServers() {
    if (env.TURN_URLS) {
      const urls = turnUrls(env.TURN_URLS);
      const username = env.TURN_USERNAME?.trim();
      const credential = env.TURN_CREDENTIAL?.trim();
      // Sem utilizador ou palavra-passe, o navegador também recusa criar a chamada.
      if (urls.length && username && credential) return [STUN, { urls, username, credential }];
      console.error('TURN incompleto: confirme TURN_URLS, TURN_USERNAME e TURN_CREDENTIAL.');
      return [STUN];
    }
    if (!env.CLOUDFLARE_TURN_KEY_ID || !env.CLOUDFLARE_TURN_API_TOKEN) return [STUN];
    if (cached && Date.now() - cached.at < REFRESH_MS) return cached.servers;
    try {
      const res = await fetchFn(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.CLOUDFLARE_TURN_KEY_ID)}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.CLOUDFLARE_TURN_API_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ttl: TTL_SECONDS }),
          signal: AbortSignal.timeout(4000),
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { iceServers } = await res.json();
      cached = { at: Date.now(), servers: [].concat(iceServers) };
      return cached.servers;
    } catch (err) {
      console.error('TURN da Cloudflare indisponível:', err.message);
      return [STUN];
    }
  };
}
