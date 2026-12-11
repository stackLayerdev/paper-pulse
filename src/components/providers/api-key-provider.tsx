'use client';

import * as React from 'react';
import type { ModelInfo } from '@/lib/models/adapters';
import type { ProviderId } from '@/types/domain';

type ExternalProvider = Exclude<ProviderId, 'builtin'>;
type SessionKeyMap = Partial<Record<ExternalProvider, string>>;

interface ApiKeyContextValue {
  /**
   * Session-only in-memory keys. Never persisted to localStorage, Firestore, or server.
   */
  hasKey: (provider: ExternalProvider) => boolean;
  getKey: (provider: ExternalProvider) => string | undefined;
  setKey: (provider: ExternalProvider, value: string) => void;
  clearKey: (provider: ExternalProvider) => void;
  clearAllKeys: () => void;
  activeProviders: ExternalProvider[];
  /**
   * Dynamically discovered Gemini models accessible to the active session key.
   */
  geminiModels: ModelInfo[];
  recommendedGeminiModelId: string | null;
  setDiscoveredGeminiModels: (models: ModelInfo[], recommendedId: string | null) => void;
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
  const [geminiModels, setGeminiModels] = React.useState<ModelInfo[]>([]);
  const [recommendedGeminiModelId, setRecommendedGeminiModelId] = React.useState<string | null>(
    null
  );
  const [driveAccessToken, setDriveAccessToken] = React.useState<string | null>(null);

  const hasKey = React.useCallback(
    (provider: ExternalProvider) => Boolean(keys[provider]?.trim()),
    [keys]
  );

  const getKey = React.useCallback(
    (provider: ExternalProvider) => keys[provider],
    [keys]
  );

  const setKey = React.useCallback(
    (provider: ExternalProvider, value: string) => {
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

  const clearKey = React.useCallback((provider: ExternalProvider) => {
    setKeys((prev) => {
      const next = { ...prev };
      delete next[provider];
      return next;
    });
    if (provider === 'gemini') {
      setGeminiModels([]);
      setRecommendedGeminiModelId(null);
    }
  }, []);

  const clearAllKeys = React.useCallback(() => {
    setKeys({});
    setGeminiModels([]);
    setRecommendedGeminiModelId(null);
    setDriveAccessToken(null);
  }, []);

  const setDiscoveredGeminiModels = React.useCallback(
    (models: ModelInfo[], recommendedId: string | null) => {
      setGeminiModels(models);
      setRecommendedGeminiModelId(recommendedId);
    },
    []
  );

  const activeProviders = React.useMemo(
    () =>
      (Object.keys(keys) as ExternalProvider[]).filter((k) =>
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
        geminiModels,
        recommendedGeminiModelId,
        setDiscoveredGeminiModels,
        driveAccessToken,
        setDriveAccessToken,
      }}
    >
      {children}
    </ApiKeyContext.Provider>
  );
}
