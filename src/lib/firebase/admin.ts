import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getServerEnv } from '@/lib/env';

let adminApp: App | null = null;

export function hasFirebaseAdminCredentials(): boolean {
  const env = getServerEnv();
  return Boolean(
    env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (env.FIREBASE_ADMIN_PROJECT_ID &&
        env.FIREBASE_ADMIN_CLIENT_EMAIL &&
        env.FIREBASE_ADMIN_PRIVATE_KEY)
  );
}

export function getFirebaseAdminApp(): App {
  if (adminApp) return adminApp;
  if (getApps().length > 0) {
    adminApp = getApps()[0]!;
    return adminApp;
  }

  const env = getServerEnv();
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    adminApp = initializeApp({
      credential: cert(parsed),
      storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
    return adminApp;
  }

  if (
    env.FIREBASE_ADMIN_PROJECT_ID &&
    env.FIREBASE_ADMIN_CLIENT_EMAIL &&
    env.FIREBASE_ADMIN_PRIVATE_KEY
  ) {
    adminApp = initializeApp({
      credential: cert({
        projectId: env.FIREBASE_ADMIN_PROJECT_ID,
        clientEmail: env.FIREBASE_ADMIN_CLIENT_EMAIL,
        privateKey: env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
      storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
    return adminApp;
  }

  throw new Error(
    'Firebase Admin credentials are not configured on the server. Set FIREBASE_ADMIN_* or FIREBASE_SERVICE_ACCOUNT_JSON.'
  );
}

export function getAdminAuth() {
  return getAuth(getFirebaseAdminApp());
}

export function getAdminDb() {
  return getFirestore(getFirebaseAdminApp());
}

export function getAdminStorage() {
  return getStorage(getFirebaseAdminApp());
}

export interface AuthenticatedCaller {
  uid: string;
  email: string | undefined;
  decoded: DecodedIdToken;
}

/**
 * Verifies the Bearer Firebase ID token from Authorization header.
 * Never trusts client-supplied UIDs.
 */
export async function requireAuthenticatedCaller(
  request: Request
): Promise<AuthenticatedCaller> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    throw new UnauthorizedError('Missing Bearer authentication token.');
  }

  const token = match[1].trim();
  if (!hasFirebaseAdminCredentials()) {
    throw new ServiceUnavailableError(
      'Server-side Firebase Admin credentials are not configured.'
    );
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(token, true);
    return {
      uid: decoded.uid,
      email: decoded.email,
      decoded,
    };
  } catch {
    throw new UnauthorizedError('Invalid or expired authentication token.');
  }
}

export class UnauthorizedError extends Error {
  status = 401;
}

export class ForbiddenError extends Error {
  status = 403;
}

export class ServiceUnavailableError extends Error {
  status = 503;
}
