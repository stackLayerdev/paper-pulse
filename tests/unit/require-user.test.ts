import { describe, it, expect, afterEach } from 'vitest';
import {
  requireUser,
  signInternalToken,
  verifyInternalToken,
} from '@/lib/auth/require-user';
import { UnauthorizedError } from '@/lib/firebase/admin';

describe('Authentication & Internal Continuation Tokens', () => {
  const originalSecret = process.env.INTERNAL_SIGNING_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.INTERNAL_SIGNING_SECRET;
    } else {
      process.env.INTERNAL_SIGNING_SECRET = originalSecret;
    }
  });

  it('rejects requests without a Bearer token', async () => {
    const req = new Request('http://localhost:3000/api/settings');
    await expect(requireUser(req)).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('signs and verifies internal continuation tokens and detects tampering', () => {
    process.env.INTERNAL_SIGNING_SECRET = '0123456789abcdef0123456789abcdef';
    const token = signInternalToken({ uid: 'user-1', runId: 'run-42' }, 60);
    const claims = verifyInternalToken(token);
    expect(claims.uid).toBe('user-1');
    expect(claims.runId).toBe('run-42');

    const tampered = token.slice(0, -2) + 'XX';
    expect(() => verifyInternalToken(tampered)).toThrow(UnauthorizedError);
  });

  it('rejects expired internal continuation tokens', () => {
    process.env.INTERNAL_SIGNING_SECRET = '0123456789abcdef0123456789abcdef';
    const expired = signInternalToken({ uid: 'user-1', runId: 'run-42' }, -10);
    expect(() => verifyInternalToken(expired)).toThrow(UnauthorizedError);
  });
});
