import { createHmac, timingSafeEqual } from 'node:crypto';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  ensureLocalEmulator,
  getAdminAuth,
  hasFirebaseAdminCredentials,
  isEmulatorActive,
  ServiceUnavailableError,
  UnauthorizedError,
} from '@/lib/firebase/admin';

export interface AuthenticatedUser {
  uid: string;
  email: string | undefined;
  displayName: string | undefined;
  photoURL: string | undefined;
  decoded: DecodedIdToken;
}

/**
 * Verifies the Firebase ID token from Authorization: Bearer <idToken>.
 * Never trusts client-supplied UIDs and never falls back to unauthenticated stubs.
 */
export async function requireUser(request: Request): Promise<AuthenticatedUser> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    throw new UnauthorizedError('Missing Bearer authentication token.');
  }

  ensureLocalEmulator();

  if (!hasFirebaseAdminCredentials() && !isEmulatorActive()) {
    throw new ServiceUnavailableError(
      'Server-side Firebase Admin credentials are not configured.'
    );
  }

  const token = match[1].trim();

  try {
    const decoded = await getAdminAuth().verifyIdToken(token, !isEmulatorActive());
    return {
      uid: decoded.uid,
      email: decoded.email,
      displayName: typeof decoded.name === 'string' ? decoded.name : undefined,
      photoURL: typeof decoded.picture === 'string' ? decoded.picture : undefined,
      decoded,
    };
  } catch {
    throw new UnauthorizedError('Invalid or expired authentication token.');
  }
}

export interface InternalContinuationClaims {
  uid: string;
  runId: string;
  exp: number;
}

function getInternalSecret(): string {
  const secret = process.env.INTERNAL_SIGNING_SECRET;
  if (!secret || secret.length < 16) {
    throw new ServiceUnavailableError('INTERNAL_SIGNING_SECRET is not configured.');
  }
  return secret;
}

/**
 * Signs a short-lived HMAC-SHA256 token for chained resumable run requests.
 */
export function signInternalToken(
  claims: Omit<InternalContinuationClaims, 'exp'>,
  ttlSeconds = 300
): string {
  const payload: InternalContinuationClaims = {
    ...claims,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getInternalSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyInternalToken(token: string): InternalContinuationClaims {
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new UnauthorizedError('Invalid internal continuation token format.');
  }
  const [encoded, sig] = parts as [string, string];
  const expected = createHmac('sha256', getInternalSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    throw new UnauthorizedError('Invalid internal continuation token signature.');
  }

  const claims = JSON.parse(
    Buffer.from(encoded, 'base64url').toString('utf8')
  ) as InternalContinuationClaims;

  if (!claims.uid || !claims.runId || !claims.exp) {
    throw new UnauthorizedError('Malformed internal continuation token.');
  }
  if (claims.exp < Math.floor(Date.now() / 1000)) {
    throw new UnauthorizedError('Internal continuation token expired.');
  }
  return claims;
}
