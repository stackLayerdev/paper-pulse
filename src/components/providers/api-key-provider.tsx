'use client';

import * as React from 'react';
import type { ProviderId } from '@/types/domain';

type SessionKeyMap = Partial<Record<Exclude<ProviderId, 'builtin'>, string>>;

interface ApiKeyContextValue {
  /**
   * Session-only in-memory keys. Never persisted to localStorage, Firestore, or server.
   */
  hasKey: (provider: Exclude<ProviderId, 'builtin'>) => boolean;
  getKey: (provider: Exclude<ProviderId, 'builtin'>) => string | undefined;
  setKey: (provider: Exclude<ProviderId, 'builtin'>, value: string) => void;
  clearKey: (provider: Exclude<ProviderId, 'builtin'>) => void;
  clearAllKeys: () => void;
  activeProviders: Array<Exclude<ProviderId, 'builtin'>>;
  /**
   * Session-only Google Drive OAuth access token (granted via explicit consent).
   */
  driveAccessToken: string | null;
  setDriveAccessToken: (token: string | null) => void;
}

const ApiKeyContext = React.createContext<ApiKeyContextValue | null>(null);

export function useSessionApiKeys() {
  const ctx = React.useContext(ApiKeyContext);
  if (!ctx) throw new Error('useSessionApiKeys must be used within ApiKeyProvider');
  return ctx;
}

export function ApiKeyProvider({ children }: { children: React.ReactNode }) {
  // Strictly in-memory React state: cleared on page reload or session end.
  const [keys, setKeys] = React.useState<SessionKeyMap>({});
  const [driveAccessToken, setDriveAccessToken] = React.useState<string | null>(null);

  const hasKey = React.useCallback(
    (provider: Exclude<ProviderId, 'builtin'>) => Boolean(keys[provider]?.trim()),
    [keys]
  );

  const getKey = React.useCallback(
    (provider: Exclude<ProviderId, 'builtin'>) => keys[provider],
    [keys]
  );

  const setKey = React.useCallback(
    (provider: Exclude<ProviderId, 'builtin'>, value: string) => {
      const trimmed = value.trim();
      setKeys((prev) => {
        if (!trimmed) {
          const next = { ...prev };
          delete next[provider];
          return next;
        }
        return { ...prev, [provider]: trimmed };
      });
    },
    []
  );

  const clearKey = React.useCallback((provider: Exclude<ProviderId, 'builtin'>) => {
    setKeys((prev) => {
      const next = { ...prev };
      delete next[provider];
      return next;
    });
  }, []);

  const clearAllKeys = React.useCallback(() => {
    setKeys({});
    setDriveAccessToken(null);
  }, []);

  const activeProviders = React.useMemo(
    () =>
      (Object.keys(keys) as Array<Exclude<ProviderId, 'builtin'>>).filter((k) =>
        Boolean(keys[k]?.trim())
      ),
    [keys]
  );

  return (
    <ApiKeyContext.Provider
      value={{
        hasKey,
        getKey,
        setKey,
        clearKey,
        clearAllKeys,
        activeProviders,
        driveAccessToken,
        setDriveAccessToken,
      }}
    >
      {children}
    </ApiKeyContext.Provider>
  );
}
