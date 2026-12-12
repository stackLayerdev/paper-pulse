import { getAdminDb } from '@/lib/firebase/admin';
import type { AuthenticatedUser } from '@/lib/auth/require-user';
import {
  DEFAULT_USER_SETTINGS,
  type UserDoc,
  type UserProfile,
  type UserSettings,
} from '@/types/domain';

export function mergeUserSettings(raw?: Partial<UserSettings> | null): UserSettings {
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

export async function getOrCreateUserDoc(user: AuthenticatedUser): Promise<UserDoc> {
  const db = getAdminDb();
  const ref = db.doc(`users/${user.uid}`);
  const snap = await ref.get();

  if (snap.exists) {
    const data = snap.data() as Partial<UserDoc>;
    if (data.profile && data.settings) {
      return {
        profile: data.profile,
        settings: mergeUserSettings(data.settings),
      };
    }
  }

  const initial: UserDoc = {
    profile: {
      email: user.email || '',
      displayName: user.displayName || 'Researcher',
      ...(user.photoURL ? { photoURL: user.photoURL } : {}),
      createdAt: Date.now(),
      timezone: 'UTC',
      onboardingCompleted: false,
      onboardingDismissed: false,
    },
    settings: mergeUserSettings(null),
  };

  await ref.set(initial, { merge: true });
  return initial;
}

export async function updateUserDocFields(
  uid: string,
  updates: {
    profile?: Partial<UserProfile>;
    settings?: Partial<UserSettings>;
  }
): Promise<UserDoc> {
  const db = getAdminDb();
  const ref = db.doc(`users/${uid}`);
  const snap = await ref.get();
  const current = (snap.exists ? snap.data() : {}) as Partial<UserDoc>;

  const nextProfile: UserProfile = {
    email: current.profile?.email || '',
    displayName: current.profile?.displayName || 'Researcher',
    createdAt: current.profile?.createdAt || Date.now(),
    timezone: current.profile?.timezone || 'UTC',
    ...current.profile,
    ...updates.profile,
  };

  const currentSettings = mergeUserSettings(current.settings);
  const nextSettings: UserSettings = {
    gemini: { ...currentSettings.gemini, ...(updates.settings?.gemini ?? {}) },
    drive: { ...currentSettings.drive, ...(updates.settings?.drive ?? {}) },
    topics: updates.settings?.topics ?? currentSettings.topics,
    excludedKeywords: updates.settings?.excludedKeywords ?? currentSettings.excludedKeywords,
    sources: { ...currentSettings.sources, ...(updates.settings?.sources ?? {}) },
    digest: { ...currentSettings.digest, ...(updates.settings?.digest ?? {}) },
    ui: { ...currentSettings.ui, ...(updates.settings?.ui ?? {}) },
  };

  await ref.set({ profile: nextProfile, settings: nextSettings }, { merge: true });
  return { profile: nextProfile, settings: nextSettings };
}
