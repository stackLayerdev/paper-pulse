import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  tag: string;
}

export interface SecretCryptoOptions {
  /** Override 32-byte base64 encryption key (defaults to SECRETS_ENCRYPTION_KEY env var). */
  keyBase64?: string;
  /** Optional Additional Authenticated Data (e.g., `${uid}:gemini`) to bind ciphertext to context. */
  aad?: string;
}

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;
const TAG_BYTES = 16;

function resolveKey(keyBase64?: string): Buffer {
  const raw = keyBase64 ?? process.env.SECRETS_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error('SECRETS_ENCRYPTION_KEY is not configured.');
  }
  const key = Buffer.from(raw, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `SECRETS_ENCRYPTION_KEY must decode to ${KEY_BYTES} bytes (got ${key.length}).`
    );
  }
  return key;
}

export function encryptSecret(
  plaintext: string,
  options?: SecretCryptoOptions
): EncryptedPayload {
  if (!plaintext) {
    throw new Error('Cannot encrypt an empty secret.');
  }

  const key = resolveKey(options?.keyBase64);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });

  if (options?.aad) {
    cipher.setAAD(Buffer.from(options.aad, 'utf8'));
  }

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  };
}

export function decryptSecret(
  payload: EncryptedPayload,
  options?: SecretCryptoOptions
): string {
  const key = resolveKey(options?.keyBase64);
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const ciphertext = Buffer.from(payload.ciphertext, 'base64');

  if (iv.length !== IV_BYTES) {
    throw new Error('Invalid encrypted payload IV length.');
  }
  if (tag.length !== TAG_BYTES) {
    throw new Error('Invalid encrypted payload authentication tag length.');
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  if (options?.aad) {
    decipher.setAAD(Buffer.from(options.aad, 'utf8'));
  }
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
