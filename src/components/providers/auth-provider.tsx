'use client';

import * as React from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  createGoogleAuthProvider,
  getFirebaseAuth,
  getFirebaseDb,
} from '@/lib/firebase/client';
import { isFirebaseClientConfigured } from '@/lib/env';
import {
  DEFAULT_USER_SETTINGS,
  type UserDoc,
  type UserProfile,
  type UserSettings,
} from '@/types/domain';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  settings: UserSettings | null;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<UserDoc | null>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshUserDoc: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

function mergeSettings(raw?: Partial<UserSettings> | null): UserSettings {
  return {
    gemini: { ...DEFAULT_USER_SETTINGS.gemini, ...(raw?.gemini ?? {}) },
    drive: { ...DEFAULT_USER_SETTINGS.drive, ...(raw?.drive ?? {}) },
    topics: Array.isArray(raw?.topics) ? raw.topics : DEFAULT_USER_SETTINGS.topics,
    excludedKeywords: Array.isArray(raw?.excludedKeywords)
      ? raw.excludedKeywords
      : DEFAULT_USER_SETTINGS.excludedKeywords,
    sources: { ...DEFAULT_USER_SETTINGS.sources, ...(raw?.sources ?? {}) },
    digest: { ...DEFAULT_USER_SETTINGS.digest, ...(raw?.digest ?? {}) },
    ui: { ...DEFAULT_USER_SETTINGS.ui, ...(raw?.ui ?? {}) },
  };
}

function normalizeUserDoc(firebaseUser: User, data: Record<string, unknown>): UserDoc {
  const browserTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC';

  const rawProfile = (data.profile ?? data) as Partial<UserProfile>;
  const profile: UserProfile = {
    email: rawProfile.email || firebaseUser.email || '',
    displayName: rawProfile.displayName || firebaseUser.displayName || 'Researcher',
    ...(rawProfile.photoURL || firebaseUser.photoURL
      ? { photoURL: rawProfile.photoURL || firebaseUser.photoURL || undefined }
      : {}),
    createdAt: typeof rawProfile.createdAt === 'number' ? rawProfile.createdAt : Date.now(),
    timezone: rawProfile.timezone || browserTz,
    onboardingCompleted: Boolean(rawProfile.onboardingCompleted),
    onboardingDismissed: Boolean(rawProfile.onboardingDismissed),
  };

  const settings = mergeSettings(data.settings as Partial<UserSettings> | undefined);
  return { profile, settings };
}

async function ensureUserDocument(firebaseUser: User): Promise<UserDoc> {
  const db = getFirebaseDb();
  const ref = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const raw = snap.data() as Record<string, unknown>;
    // If legacy doc lacks nested profile/settings, upgrade cleanly
    if (raw.profile && raw.settings) {
      return normalizeUserDoc(firebaseUser, raw);
    }
  }

  const browserTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC';

  const initial: UserDoc = {
    profile: {
      email: firebaseUser.email || '',
      displayName: firebaseUser.displayName || 'Researcher',
      ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL } : {}),
      createdAt: Date.now(),
      timezone: browserTz,
      onboardingCompleted: false,
      onboardingDismissed: false,
    },
    settings: {
      ...DEFAULT_USER_SETTINGS,
      digest: {
        ...DEFAULT_USER_SETTINGS.digest,
        timezone: browserTz,
      },
    },
  };

  await setDoc(ref, initial, { merge: true });
  return initial;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [userDoc, setUserDoc] = React.useState<UserDoc | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const useEmulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
    if (!isFirebaseClientConfigured() && !useEmulator) {
      setLoading(false);
      setError('Firebase client configuration is missing.');
      return;
    }

    const auth = getFirebaseAuth();
    if (
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true' &&
      typeof window !== 'undefined'
    ) {
      (window as unknown as Record<string, unknown>).__paperpilotEmulatorSignIn = async (
        email: string,
        name = 'E2E Researcher'
      ) => {
        const cred = GoogleAuthProvider.credential(
          JSON.stringify({
            sub: `emu-${email}`,
            email,
            email_verified: true,
            name,
          })
        );
        return signInWithCredential(auth, cred);
      };
    }
    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserDoc(null);
        setLoading(false);
        return;
      }

      try {
        const ensured = await ensureUserDocument(firebaseUser);
        setUserDoc(ensured);
        setError(null);

        const db = getFirebaseDb();
        unsubSnapshot = onSnapshot(
          doc(db, 'users', firebaseUser.uid),
          (snap) => {
            if (snap.exists()) {
              setUserDoc(normalizeUserDoc(firebaseUser, snap.data() as Record<string, unknown>));
            }
          },
          (err) => {
            setError(err.message);
          }
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load user workspace.');
      } finally {
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  }, []);

  const signInWithGoogle = React.useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const provider = createGoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const ensured = await ensureUserDocument(cred.user);
      setUser(cred.user);
      setUserDoc(ensured);
      return ensured;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = React.useCallback(async () => {
    const auth = getFirebaseAuth();
    await firebaseSignOut(auth);
    setUser(null);
    setUserDoc(null);
  }, []);

  const getIdToken = React.useCallback(async () => {
    if (!user) return null;
    return user.getIdToken();
  }, [user]);

  const refreshUserDoc = React.useCallback(async () => {
    if (!user) return;
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      setUserDoc(normalizeUserDoc(user, snap.data() as Record<string, unknown>));
    }
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile: userDoc?.profile ?? null,
        settings: userDoc?.settings ?? null,
        loading,
        error,
        signInWithGoogle,
        signOut,
        getIdToken,
        refreshUserDoc,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
