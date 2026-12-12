import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  type Auth,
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
 * Google Sign-In provider with minimal basic profile/email scopes only.
 * Google Drive uses a separate server-side OAuth 2.0 flow (drive.file scope).
 */
export function createGoogleAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}
