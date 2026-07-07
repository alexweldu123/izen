import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from './env.js';

// ─────────────────────────────────────────────────────────────────────────────
// Symmetric encryption for message bodies at rest (AES-256-GCM).
//
// Stored format: "<iv>:<authTag>:<ciphertext>", each part base64. GCM provides
// authenticated encryption, so tampering with any part fails decryption.
//
// The key is taken from MESSAGE_ENCRYPTION_KEY (validated as 32 bytes of hex at
// boot). Functions accept an explicit `keyHex` so they stay pure and testable.
// ─────────────────────────────────────────────────────────────────────────────

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12; // 96-bit nonce, recommended for GCM

export function encryptString(plaintext: string, keyHex: string): string {
  const key = Buffer.from(keyHex, 'hex');
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv.toString('base64'), authTag.toString('base64'), ciphertext.toString('base64')].join(
    ':',
  );
}

export function decryptString(payload: string, keyHex: string): string {
  const [ivB64, tagB64, ctB64] = payload.split(':');
  if (!ivB64 || !tagB64 || ctB64 === undefined) {
    throw new Error('Malformed ciphertext payload');
  }
  const key = Buffer.from(keyHex, 'hex');
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString(
    'utf8',
  );
}

// Convenience wrappers bound to the configured key, for any sensitive field
// (message bodies, journal entries, reflection notes).
export const encryptText = (plaintext: string): string =>
  encryptString(plaintext, env.MESSAGE_ENCRYPTION_KEY);
export const decryptText = (payload: string): string =>
  decryptString(payload, env.MESSAGE_ENCRYPTION_KEY);

// Back-compat aliases used by the messaging module.
export const encryptMessage = encryptText;
export const decryptMessage = decryptText;
