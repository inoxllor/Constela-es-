// Código para continuar uma sessão noutro dia: leva o campo dentro dele, cifrado.
// O servidor não guarda nada. Só este site o consegue abrir, por isso quem o tiver não lê os nomes.
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { pack, practiceCode, unpack } from '../public/js/codigo.js';

const IV = 12;
const TAG = 16;

export function createResume(secret, now = Date.now) {
  const key = createHmac('sha256', secret).update('continuar').digest();
  return {
    seal(objects) {
      const iv = randomBytes(IV);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([cipher.update(deflateRawSync(pack(objects, now()))), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
    },
    /** Abre também os códigos da prática, que não vão cifrados. */
    open(code) {
      const practised = practiceCode.open(code);
      if (practised) return practised;
      try {
        const raw = Buffer.from(String(code).replace(/\s/g, ''), 'base64url');
        const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, IV), { authTagLength: TAG });
        decipher.setAuthTag(raw.subarray(IV, IV + TAG));
        const packed = Buffer.concat([decipher.update(raw.subarray(IV + TAG)), decipher.final()]);
        return unpack(inflateRawSync(packed, { maxOutputLength: 64 * 1024 }).toString());
      } catch { return null; }
    },
  };
}
