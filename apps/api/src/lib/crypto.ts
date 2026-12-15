import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { maskIban, normalizeIban } from '@priduotitara/shared';
import { env } from '../env';

/**
 * IBAN šifravimas duomenų bazėje (AES-256-GCM).
 * Raktas – IBAN_ENCRYPTION_KEY (32 baitai base64). Kūrimo aplinkoje naudojamas
 * fiksuotas raktas, produkcijoje jis privalomas.
 * Formatas: v1:<iv>:<tag>:<duomenys> (base64url).
 */
let cachedKey: Buffer | null = null;
function key(): Buffer {
  if (cachedKey) return cachedKey;
  const raw = process.env.IBAN_ENCRYPTION_KEY;
  if (raw) {
    const k = Buffer.from(raw, 'base64');
    if (k.length !== 32) throw new Error('IBAN_ENCRYPTION_KEY turi būti 32 baitai (base64)');
    cachedKey = k;
  } else {
    if (env.isProd) throw new Error('Produkcijoje privaloma nurodyti IBAN_ENCRYPTION_KEY');
    cachedKey = createHash('sha256').update('priduotitara-dev-only-key').digest();
  }
  return cachedKey;
}

export function encryptIban(iban: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(normalizeIban(iban), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join(':');
}

export function decryptIban(stored: string): string {
  if (!stored.startsWith('v1:')) return stored; // seni, dar nešifruoti įrašai
  const [, iv, tag, data] = stored.split(':');
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv!, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag!, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data!, 'base64url')), decipher.final()]).toString('utf8');
}

/** Užmaskuotas IBAN iš šifruotos reikšmės (arba null). */
export function maskStored(stored: string | null | undefined): string | null {
  return stored ? maskIban(decryptIban(stored)) : null;
}
