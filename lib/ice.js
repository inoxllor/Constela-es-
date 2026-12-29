const STUN = { urls: ['stun:stun.cloudflare.com:3478'] };
const REFRESH_MS = 6 * 60 * 60 * 1000;
const TTL_SECONDS = 48 * 60 * 60;

/**
 * Servidores que ajudam os dois aparelhos a encontrarem-se (STUN) ou a retransmitir (TURN).
 * `state()` diz como está a retransmissão, sem revelar chaves nem contactar ninguém:
 * em-falta, por-verificar, falhou, ok ou definida (servidor próprio, que daqui não se consegue testar).
 */
export function createIce(env, fetchFn = fetch) {
  let cached = null;
  const cloudflare = Boolean(env.CLOUDFLARE_TURN_KEY_ID && env.CLOUDFLARE_TURN_API_TOKEN);
  let state = env.TURN_URLS ? 'definida' : cloudflare ? 'por-verificar' : 'em-falta';

  async function iceServers() {
    if (env.TURN_URLS) {
      return [STUN, {
        urls: env.TURN_URLS.split(',').map((s) => s.trim()).filter(Boolean),
        username: env.TURN_USERNAME ?? '',
        credential: env.TURN_CREDENTIAL ?? '',
      }];
    }
    if (!cloudflare) return [STUN];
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
      const servers = [].concat(iceServers ?? []);
      if (!servers.some((s) => [].concat(s.urls ?? []).some((u) => /^turns?:/.test(u)))) throw new Error('resposta sem servidores TURN');
      cached = { at: Date.now(), servers };
      state = 'ok';
      return cached.servers;
    } catch (err) {
      console.error('TURN da Cloudflare indisponível:', err.message);
      state = 'falhou';
      return [STUN];
    }
  }
  iceServers.state = () => state;
  return iceServers;
}
