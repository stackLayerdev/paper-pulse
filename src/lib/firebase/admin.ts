import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const globalForFirebase = globalThis as typeof globalThis & {
  __paperpilotAdminApp?: App;
  __paperpilotFirestoreConfigured?: boolean;
};

let adminApp: App | null = globalForFirebase.__paperpilotAdminApp ?? null;

export class UnauthorizedError extends Error {
  status = 401;
}

export class ForbiddenError extends Error {
  status = 403;
}

export class NotFoundError extends Error {
  status = 404;
}

export class ServiceUnavailableError extends Error {
  status = 503;
}

/**
 * In local development, point the Firebase Admin SDK at the local emulator
 * when no real Admin credentials are configured. Ports match firebase.json.
 * This lets authenticated API routes (e.g. /api/settings) work without
 * provisioning a service account during development.
 */
export function ensureLocalEmulator(): void {
  if (process.env.NODE_ENV !== 'development') return;
  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) return;
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
}

export function isEmulatorActive(): boolean {
  return Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
}

export function hasFirebaseAdminCredentials(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (process.env.FIREBASE_ADMIN_PROJECT_ID &&
        process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
        process.env.FIREBASE_ADMIN_PRIVATE_KEY)
  );
}

export function getFirebaseAdminApp(): App {
  if (adminApp) return adminApp;
  if (getApps().length > 0) {
    adminApp = getApps()[0]!;
    return adminApp;
  }

  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    adminApp = initializeApp({
      credential: cert(parsed),
      projectId: parsed.project_id || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
    return adminApp;
  }

  if (
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
    process.env.FIREBASE_ADMIN_PRIVATE_KEY
  ) {
    adminApp = initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
        clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    });
    return adminApp;
  }

  ensureLocalEmulator();

  if (isEmulatorActive()) {
    process.env.METADATA_SERVER_DETECTION = 'none';
    adminApp = initializeApp({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'paperpilot-emulator',
    });
    return adminApp;
  }

  throw new ServiceUnavailableError(
    'Firebase Admin credentials are not configured on the server.'
  );
}

export function getAdminAuth() {
  return getAuth(getFirebaseAdminApp());
}

export function getAdminDb() {
  const db = getFirestore(getFirebaseAdminApp());
  if (!globalForFirebase.__paperpilotFirestoreConfigured) {
    try {
      db.settings({
        ignoreUndefinedProperties: true,
      });
    } catch {
      // Ignore if Firestore was already initialized in another Next.js dev route chunk
    }
    globalForFirebase.__paperpilotFirestoreConfigured = true;
  }
  return db;
}
