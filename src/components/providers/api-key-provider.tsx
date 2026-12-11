'use client';

import * as React from 'react';
import type { ModelInfo } from '@/lib/models/adapters';
import type { ProviderId } from '@/types/domain';

type ExternalProvider = Exclude<ProviderId, 'builtin'>;
type SessionKeyMap = Partial<Record<ExternalProvider, string>>;

const SS_KEYS = 'pp_session_keys';
const SS_MODELS = 'pp_session_gemini_models';
const SS_REC_MODEL = 'pp_session_gemini_rec';
const SS_DRIVE = 'pp_session_drive_token';

interface ApiKeyContextValue {
  /**
   * Tab-scoped session-only keys (cleared when tab closes or on Sign Out).
   * Never persisted to localStorage, Firestore, or server.
   */
  hasKey: (provider: ExternalProvider) => boolean;
  getKey: (provider: ExternalProvider) => string | undefined;
  setKey: (provider: ExternalProvider, value: string) => void;
  clearKey: (provider: ExternalProvider) => void;
  clearAllKeys: () => void;
  activeProviders: ExternalProvider[];
  geminiModels: ModelInfo[];
  recommendedGeminiModelId: string | null;
  setDiscoveredGeminiModels: (models: ModelInfo[], recommendedId: string | null) => void;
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
  const [keys, setKeys] = React.useState<SessionKeyMap>({});
  const [geminiModels, setGeminiModels] = React.useState<ModelInfo[]>([]);
  const [recommendedGeminiModelId, setRecommendedGeminiModelId] = React.useState<string | null>(
    null
  );
  const [driveAccessToken, setDriveAccessTokenState] = React.useState<string | null>(null);

  // Hydrate from tab-scoped sessionStorage on mount (survives page refresh in same tab only)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const rawKeys = window.sessionStorage.getItem(SS_KEYS);
      if (rawKeys) setKeys(JSON.parse(rawKeys) as SessionKeyMap);
      const rawModels = window.sessionStorage.getItem(SS_MODELS);
      if (rawModels) setGeminiModels(JSON.parse(rawModels) as ModelInfo[]);
      const rawRec = window.sessionStorage.getItem(SS_REC_MODEL);
      if (rawRec) setRecommendedGeminiModelId(rawRec);
      const rawDrive = window.sessionStorage.getItem(SS_DRIVE);
      if (rawDrive) setDriveAccessTokenState(rawDrive);
    } catch {
      // Ignore malformed sessionStorage
    }
  }, []);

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
        const next = { ...prev };
        if (!trimmed) {
          delete next[provider];
        } else {
          next[provider] = trimmed;
        }
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem(SS_KEYS, JSON.stringify(next));
        }
        return next;
      });
    },
    []
  );

  const clearKey = React.useCallback((provider: ExternalProvider) => {
    setKeys((prev) => {
      const next = { ...prev };
      delete next[provider];
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(SS_KEYS, JSON.stringify(next));
      }
      return next;
    });
    if (provider === 'gemini') {
      setGeminiModels([]);
      setRecommendedGeminiModelId(null);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(SS_MODELS);
        window.sessionStorage.removeItem(SS_REC_MODEL);
      }
    }
  }, []);

  const setDriveAccessToken = React.useCallback((token: string | null) => {
    setDriveAccessTokenState(token);
    if (typeof window !== 'undefined') {
      if (token) window.sessionStorage.setItem(SS_DRIVE, token);
      else window.sessionStorage.removeItem(SS_DRIVE);
    }
  }, []);

  const clearAllKeys = React.useCallback(() => {
    setKeys({});
    setGeminiModels([]);
    setRecommendedGeminiModelId(null);
    setDriveAccessTokenState(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(SS_KEYS);
      window.sessionStorage.removeItem(SS_MODELS);
      window.sessionStorage.removeItem(SS_REC_MODEL);
      window.sessionStorage.removeItem(SS_DRIVE);
    }
  }, []);

  const setDiscoveredGeminiModels = React.useCallback(
    (models: ModelInfo[], recommendedId: string | null) => {
      setGeminiModels(models);
      setRecommendedGeminiModelId(recommendedId);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(SS_MODELS, JSON.stringify(models));
        if (recommendedId) window.sessionStorage.setItem(SS_REC_MODEL, recommendedId);
        else window.sessionStorage.removeItem(SS_REC_MODEL);
      }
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
