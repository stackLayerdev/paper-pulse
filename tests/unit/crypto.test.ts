import { describe, it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { decryptSecret, encryptSecret } from '@/lib/crypto/secrets';

function makeKey(): string {
  return randomBytes(32).toString('base64');
}

describe('AES-256-GCM Secret Encryption', () => {
  it('encrypts and decrypts round-trip with AAD binding', () => {
    const keyBase64 = makeKey();
    const plaintext = 'AIzaSyTestSecretKey1234567890';
    const payload = encryptSecret(plaintext, { keyBase64, aad: 'uid-1:gemini' });

    expect(payload.ciphertext).toBeTruthy();
    expect(payload.ciphertext).not.toContain(plaintext);
    expect(Buffer.from(payload.iv, 'base64').length).toBe(12);
    expect(Buffer.from(payload.tag, 'base64').length).toBe(16);

    const decrypted = decryptSecret(payload, { keyBase64, aad: 'uid-1:gemini' });
    expect(decrypted).toBe(plaintext);
  });

  it('fails on modified ciphertext (tamper detection)', () => {
    const keyBase64 = makeKey();
    const payload = encryptSecret('refresh_token_secret', { keyBase64, aad: 'uid-1:drive' });
    const raw = Buffer.from(payload.ciphertext, 'base64');
    raw[0] = (raw[0] ?? 0) ^ 0xff;

    expect(() =>
      decryptSecret(
        { ...payload, ciphertext: raw.toString('base64') },
        { keyBase64, aad: 'uid-1:drive' }
      )
    ).toThrow();
  });

  it('fails with wrong key or wrong AAD', () => {
    const keyA = makeKey();
    const keyB = makeKey();
    const payload = encryptSecret('secret-value', { keyBase64: keyA, aad: 'uid-1:gemini' });

    expect(() =>
      decryptSecret(payload, { keyBase64: keyB, aad: 'uid-1:gemini' })
    ).toThrow();

    expect(() =>
      decryptSecret(payload, { keyBase64: keyA, aad: 'uid-2:gemini' })
    ).toThrow();
  });

  it('rejects empty plaintext and invalid key lengths', () => {
    const keyBase64 = makeKey();
    expect(() => encryptSecret('', { keyBase64 })).toThrow();
    expect(() =>
      encryptSecret('abc', { keyBase64: Buffer.from('too-short').toString('base64') })
    ).toThrow();
  });
});
