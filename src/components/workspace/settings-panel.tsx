'use client';

import * as React from 'react';
import {
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import {
  getDriveIntegrationState,
  saveDriveIntegrationState,
} from '@/lib/firebase/workspace';
import { useAuth } from '@/components/providers/auth-provider';
import { useTheme } from '@/components/providers/theme-provider';
import { useSessionApiKeys } from '@/components/providers/api-key-provider';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { BUILTIN_MODEL, type ModelInfo } from '@/lib/models/adapters';
import type { ProviderId } from '@/types/domain';

export function SettingsPanel() {
  const { user, profile, updateProfile, getIdToken, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const {
    hasKey,
    setKey,
    clearKey,
    clearAllKeys,
    getKey,
    geminiModels,
    recommendedGeminiModelId,
    setDiscoveredGeminiModels,
    driveAccessToken,
    setDriveAccessToken,
  } = useSessionApiKeys();
  const { toast } = useToast();

  const [displayName, setDisplayName] = React.useState(profile?.displayName || '');
  const [preferredProvider, setPreferredProvider] = React.useState<ProviderId>(
    profile?.preferredProvider || 'builtin'
  );
  const [preferredModel, setPreferredModel] = React.useState(
    profile?.preferredModel || BUILTIN_MODEL.modelId
  );
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [keyInput, setKeyInput] = React.useState('');
  const [showKey, setShowKey] = React.useState(false);
  const [testingKey, setTestingKey] = React.useState(false);
  const [connectingDrive, setConnectingDrive] = React.useState(false);
  const [drivePersisted, setDrivePersisted] = React.useState(false);

  React.useEffect(() => {
    if (!user) return;
    getDriveIntegrationState(user.uid)
      .then((state) => {
        if (state?.connected) setDrivePersisted(true);
      })
      .catch(() => {});
  }, [user]);

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateProfile({
        displayName: displayName.trim() || 'Researcher',
        preferredProvider,
        preferredModel,
        theme,
      });
      toast({ title: 'Settings saved', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to save settings',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConnectAndFetchGemini = async (activateKey: boolean) => {
    const candidate = keyInput.trim() || getKey('gemini') || '';
    if (!candidate) {
      toast({ title: 'Enter your Google Gemini API key first', variant: 'error' });
      return;
    }

    setTestingKey(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/providers/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          provider: 'gemini',
          ephemeralApiKey: candidate,
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          ok: boolean;
          message: string;
          models?: ModelInfo[];
          recommendedModelId?: string;
        };
        error?: { message: string };
      };

      if (json.ok && json.data?.ok && json.data.models?.length) {
        if (activateKey) {
          setKey('gemini', candidate);
          setKeyInput('');
          setShowKey(false);
        }
        setDiscoveredGeminiModels(
          json.data.models,
          json.data.recommendedModelId || json.data.models[0]!.modelId
        );
        const recId = json.data.recommendedModelId || json.data.models[0]!.modelId;
        setPreferredProvider('gemini');
        setPreferredModel(recId);
        await updateProfile({
          preferredProvider: 'gemini',
          preferredModel: recId,
        }).catch(() => {});

        toast({
          title: 'Gemini connected & models loaded',
          description: `Recommended model: ${recId}`,
          variant: 'success',
        });
      } else {
        toast({
          title: 'Gemini connection failed',
          description:
            json.data?.message || json.error?.message || 'Could not verify Gemini API key.',
          variant: 'error',
        });
      }
    } finally {
      setTestingKey(false);
    }
  };

  const availableModels: ModelInfo[] =
    preferredProvider === 'gemini'
      ? geminiModels
      : [BUILTIN_MODEL];

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold">Workspace Settings</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Manage your profile, appearance, Google Gemini models, session API key, and Google Drive.
        </p>
      </div>

      {/* Profile & Appearance */}
      <Card className="space-y-4">
        <h3 className="text-sm font-semibold">Profile &amp; Appearance</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Display Name
            </label>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Email
            </label>
            <Input value={profile?.email || ''} disabled />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div>
            <p className="text-xs font-medium">Theme</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Dark-first default with optional light mode
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={theme === 'dark' ? 'primary' : 'secondary'}
              onClick={() => setTheme('dark')}
            >
              Dark
            </Button>
            <Button
              size="sm"
              variant={theme === 'light' ? 'primary' : 'secondary'}
              onClick={() => setTheme('light')}
            >
              Light
            </Button>
          </div>
        </div>
      </Card>

      {/* Session-Only Gemini API Key & Dynamic Model Discovery */}
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold">
              AI Provider → Google Gemini API Key (Session-Only)
            </h3>
          </div>
          <Badge variant={hasKey('gemini') ? 'success' : 'default'}>
            {hasKey('gemini') ? 'Active in Session' : 'Not Set'}
          </Badge>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p>
            Your Google Gemini key stays strictly in browser memory for this session and is
            never saved to Firestore, localStorage, or server logs. When you activate or test
            your key, PaperPulse fetches the exact models your key can access and recommends the
            best one.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder={
                hasKey('gemini')
                  ? 'Active in session (enter new AIza... key to replace)'
                  : 'AIza...'
              }
              autoComplete="off"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Hide key' : 'Show key'}
              className="absolute right-2.5 top-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <Button
            variant="primary"
            size="sm"
            disabled={testingKey}
            onClick={() => handleConnectAndFetchGemini(true)}
          >
            {testingKey ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Fetching Models…
              </>
            ) : (
              'Activate & Fetch Models'
            )}
          </Button>
          {hasKey('gemini') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearKey('gemini');
                setPreferredProvider('builtin');
                setPreferredModel(BUILTIN_MODEL.modelId);
                toast({ title: 'Gemini session key removed', variant: 'info' });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {/* Model Selection based on fetched key access */}
        <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Active Engine
            </label>
            <select
              value={preferredProvider}
              onChange={(e) => {
                const nextP = e.target.value as ProviderId;
                setPreferredProvider(nextP);
                if (nextP === 'builtin') {
                  setPreferredModel(BUILTIN_MODEL.modelId);
                } else if (recommendedGeminiModelId) {
                  setPreferredModel(recommendedGeminiModelId);
                }
              }}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="builtin">Built-in Academic Synthesizer</option>
              <option value="gemini" disabled={geminiModels.length === 0}>
                Google Gemini ({geminiModels.length > 0 ? `${geminiModels.length} models` : 'Enter key first'})
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Model {recommendedGeminiModelId && preferredProvider === 'gemini' ? '(Best Recommended Selected)' : ''}
            </label>
            <select
              value={preferredModel}
              onChange={(e) => setPreferredModel(e.target.value)}
              disabled={availableModels.length === 0}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {availableModels.map((m) => (
                <option key={m.modelId} value={m.modelId}>
                  {m.label}
                  {m.recommended ? ' ★ Recommended' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {recommendedGeminiModelId && (
          <div className="flex items-center gap-2 text-xs text-indigo-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              Recommended for your key: <code>{recommendedGeminiModelId}</code>
            </span>
          </div>
        )}

        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            disabled={savingProfile}
            onClick={handleSaveProfile}
          >
            {savingProfile ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…
              </>
            ) : (
              'Save Preferences'
            )}
          </Button>
        </div>
      </Card>

      {/* Connected Services — Explicit-Consent Google Drive */}
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-indigo-400" />
            <div>
              <h3 className="text-sm font-semibold">Connected Services → Google Drive</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Optional explicit-consent Drive export using minimal{' '}
                <code>drive.file</code> scope (session-only token).
              </p>
            </div>
          </div>
          <Badge variant={driveAccessToken ? 'success' : drivePersisted ? 'accent' : 'default'}>
            {driveAccessToken
              ? 'Connected (Active)'
              : drivePersisted
                ? 'Saved (Refresh Session)'
                : 'Not Connected'}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {!driveAccessToken ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={connectingDrive || !user}
              onClick={async () => {
                if (!user) return;
                setConnectingDrive(true);
                try {
                  const provider = new GoogleAuthProvider();
                  provider.addScope('https://www.googleapis.com/auth/drive.file');
                  provider.setCustomParameters({ prompt: 'consent' });
                  const cred = await reauthenticateWithPopup(user, provider);
                  const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
                  if (oauthCred?.accessToken) {
                    setDriveAccessToken(oauthCred.accessToken);
                    await saveDriveIntegrationState(user.uid, true);
                    setDrivePersisted(true);
                    toast({
                      title: 'Google Drive connected & saved',
                      variant: 'success',
                    });
                  } else {
                    toast({
                      title: 'Drive token not returned',
                      description: 'Please allow Drive file access in the consent popup.',
                      variant: 'error',
                    });
                  }
                } catch (err) {
                  toast({
                    title: 'Google Drive connection failed',
                    description: err instanceof Error ? err.message : undefined,
                    variant: 'error',
                  });
                } finally {
                  setConnectingDrive(false);
                }
              }}
            >
              {connectingDrive
                ? 'Connecting…'
                : drivePersisted
                  ? 'Reconnect Drive Session'
                  : 'Connect Google Drive'}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                setDriveAccessToken(null);
                if (user) {
                  await saveDriveIntegrationState(user.uid, false).catch(() => {});
                }
                setDrivePersisted(false);
                toast({ title: 'Google Drive disconnected', variant: 'info' });
              }}
            >
              Disconnect Drive
            </Button>
          )}
        </div>
      </Card>

      {/* Account Security */}
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Account Session</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Signed in via Google Authentication. Clear session keys or sign out anytime.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              clearAllKeys();
              toast({ title: 'All session API keys cleared', variant: 'info' });
            }}
          >
            Clear Session Keys
          </Button>
          <Button variant="danger" size="sm" onClick={() => signOut()}>
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
}
