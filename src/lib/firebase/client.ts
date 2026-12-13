import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  type Auth,
  type UserCredential,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getPublicEnv, isFirebaseClientConfigured } from '@/lib/env';

let cachedApp: FirebaseApp | null = null;
let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;

export function getFirebaseApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  const env = getPublicEnv();
  const useEmulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';

  if (!isFirebaseClientConfigured() && !useEmulator) {
    throw new Error(
      'Firebase client configuration is missing. Check NEXT_PUBLIC_FIREBASE_* environment variables.'
    );
  }

  cachedApp = getApps().length
    ? getApp()
    : initializeApp({
        apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
        authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'localhost',
        projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'paperpilot-emulator',
        storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
        appId: env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:000000:web:000000',
      });
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  const auth = getAuth(getFirebaseApp());
  if (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true' &&
    !authEmulatorConnected &&
    typeof window !== 'undefined'
  ) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    authEmulatorConnected = true;
  }
  return auth;
}

export function getFirebaseDb(): Firestore {
  const db = getFirestore(getFirebaseApp());
  if (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true' &&
    !firestoreEmulatorConnected &&
    typeof window !== 'undefined'
  ) {
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    firestoreEmulatorConnected = true;
  }
  return db;
}

/**
 * Google Sign-In provider that requests the basic profile/email scopes plus the
 * Google Drive `drive.file` scope so interactive Drive uploads can use the
 * Firebase-supplied access token instead of a separate Google Cloud Console
 * OAuth client.
 */
export function createGoogleAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  return provider;
}

/**
 * Extracts the Google OAuth access token from a `signInWithPopup` /
 * `signInWithRedirect` result obtained through `createGoogleAuthProvider`.
 * Returns `null` when no Drive-scoped token is available (e.g. redirect
 * handling where `credentialFromResult` returns null).
 */
export function getGoogleDriveAccessToken(result: UserCredential): string | null {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  return credential?.accessToken ?? null;
}
