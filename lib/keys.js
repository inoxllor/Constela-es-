import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const DAY = 24 * 60 * 60 * 1000;
export const LINK_DAYS = 30;

const equal = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * As chaves de cada sessão são assinadas em vez de guardadas, por isso os
 * convites continuam válidos depois de o servidor reiniciar.
 */
export function createKeyring(secret, now = Date.now) {
  const sign = (id, role) =>
    createHmac('sha256', secret).update(`${role}:${id}`).digest('base64url').slice(0, 32);

  return {
    /** @param from início da validade, para sessões marcadas com antecedência */
    create(from = now()) {
      const expires = Math.floor((from + LINK_DAYS * DAY) / 1000).toString(36);
      const id = `${randomBytes(9).toString('hex')}-${expires}`;
      return { id, host: sign(id, 'host'), guest: sign(id, 'guest'), group: sign(id, 'group') };
    },
    sign,
    /**
     * @param role 'host' (terapeuta), 'guest' (cliente) ou 'group' (representantes e observadores)
     * @returns {'ok'|'invalid'|'expired'}
     */
    check(id, role, key) {
      if (!['host', 'guest', 'group'].includes(role)) return 'invalid';
      const m = /^[0-9a-f]{18}-([0-9a-z]{1,9})$/.exec(String(id));
      if (!m || !equal(sign(id, role), key)) return 'invalid';
      return parseInt(m[1], 36) * 1000 > now() ? 'ok' : 'expired';
    },
  };
}

/**
 * Impressão do código de terapeuta, que pode ficar no repositório. Só é segura
 * com códigos gerados ao acaso (80 bits): um código curto adivinha-se a partir dela.
 */
export const codeHash = (code) =>
  createHash('sha256').update(String(code).toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');

export function newCode() {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789'; // sem l, o, 0 e 1
  return Array.from(randomBytes(16), (b) => alphabet[b % 32]).join('').match(/.{4}/g).join('-');
}

export const sameCode = (a, b) => {
  const h = (v) => createHmac('sha256', 'code').update(String(v)).digest();
  return timingSafeEqual(h(a), h(b));
};
