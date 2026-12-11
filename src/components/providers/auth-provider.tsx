'use client';

import * as React from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  createGoogleAuthProvider,
  getFirebaseAuth,
  getFirebaseDb,
} from '@/lib/firebase/client';
import { isFirebaseClientConfigured } from '@/lib/env';
import type { UserProfile } from '@/types/domain';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

async function ensureUserProfile(firebaseUser: User): Promise<UserProfile> {
  const db = getFirebaseDb();
  const ref = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    return snap.data() as UserProfile;
  }

  const now = Date.now();
  const initialProfile: UserProfile = {
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    displayName: firebaseUser.displayName || 'Researcher',
    ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL } : {}),
    role: 'user',
    onboardingCompleted: false,
    interests: [],
    preferredProvider: 'builtin',
    preferredModel: 'paperpulse-research-synthesizer',
    theme: 'dark',
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(ref, initialProfile);
  return initialProfile;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isFirebaseClientConfigured()) {
      setLoading(false);
      setError('Firebase configuration is missing.');
      return;
    }

    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const userProfile = await ensureUserProfile(firebaseUser);
        setProfile(userProfile);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load user profile.');
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = React.useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const provider = createGoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const userProfile = await ensureUserProfile(cred.user);
      setUser(cred.user);
      setProfile(userProfile);
      return userProfile;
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
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('pp_session_keys');
      window.sessionStorage.removeItem('pp_session_gemini_models');
      window.sessionStorage.removeItem('pp_session_gemini_rec');
      window.sessionStorage.removeItem('pp_session_drive_token');
    }
    setUser(null);
    setProfile(null);
  }, []);

  const updateProfile = React.useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!user) throw new Error('Not authenticated');
      const db = getFirebaseDb();
      const ref = doc(db, 'users', user.uid);
      const updated = { ...patch, updatedAt: Date.now() };
      await updateDoc(ref, updated);
      setProfile((prev) => (prev ? { ...prev, ...updated } : prev));
    },
    [user]
  );

  const getIdToken = React.useCallback(async () => {
    if (!user) return null;
    return user.getIdToken();
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        error,
        signInWithGoogle,
        signOut,
        updateProfile,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
