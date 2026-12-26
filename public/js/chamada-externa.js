// Chamada noutra app: só se aceita uma ligação https, posta pelo terapeuta.
const APPS = [
  [/^meet\.google\.com$/, 'Google Meet'], [/^(call\.whatsapp\.com|wa\.me)$/, 'WhatsApp'], [/(^|\.)zoom\.(us|com)$/, 'Zoom'],
  [/^teams\.(microsoft|live)\.com$/, 'Microsoft Teams'], [/^meet\.jit\.si$/, 'Jitsi Meet'],
];

/** Endereço limpo, ou null se não servir. Aceita o texto inteiro de um convite. */
export function cleanCallUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2000) return null;
  const words = raw.trim().split(/\s+/);
  const found = words.find((w) => /^https:\/\//i.test(w)) ?? (words.length === 1 && /^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(words[0]) ? `https://${words[0]}` : null);
  try {
    const url = new URL(found);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.') || url.href.length > 500) return null;
    return url.href;
  } catch { return null; }
}

export function appName(url) {
  const { hostname } = new URL(url);
  return APPS.find(([test]) => test.test(hostname))?.[1] ?? hostname;
}
