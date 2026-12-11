'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import { useAuth } from '@/components/providers/auth-provider';
import { useTheme } from '@/components/providers/theme-provider';
import { useSessionApiKeys } from '@/components/providers/api-key-provider';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SUPPORTED_MODELS } from '@/lib/models/adapters';
import type { ProviderId } from '@/types/domain';

type ExternalProvider = Exclude<ProviderId, 'builtin'>;

const PROVIDERS: Array<{
  id: ExternalProvider;
  name: string;
  placeholder: string;
}> = [
  { id: 'openai', name: 'OpenAI', placeholder: 'sk-...' },
  { id: 'anthropic', name: 'Anthropic', placeholder: 'sk-ant-...' },
  { id: 'gemini', name: 'Google Gemini', placeholder: 'AIza...' },
];

export function SettingsPanel() {
  const { user, profile, updateProfile, getIdToken, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const {
    hasKey,
    setKey,
    clearKey,
    clearAllKeys,
    getKey,
    driveAccessToken,
    setDriveAccessToken,
  } = useSessionApiKeys();
  const { toast } = useToast();
  const [connectingDrive, setConnectingDrive] = React.useState(false);

  const [displayName, setDisplayName] = React.useState(profile?.displayName || '');
  const [preferredProvider, setPreferredProvider] = React.useState<ProviderId>(
    profile?.preferredProvider || 'builtin'
  );
  const [preferredModel, setPreferredModel] = React.useState(
    profile?.preferredModel || 'paperpulse-research-synthesizer'
  );
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [selectedKeyProvider, setSelectedKeyProvider] =
    React.useState<ExternalProvider>('openai');
  const [keyInput, setKeyInput] = React.useState('');
  const [showKey, setShowKey] = React.useState(false);
  const [testingKey, setTestingKey] = React.useState(false);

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

  const handleSaveSessionKey = () => {
    if (!keyInput.trim()) return;
    setKey(selectedKeyProvider, keyInput);
    setKeyInput('');
    setShowKey(false);
    toast({
      title: `${selectedKeyProvider.toUpperCase()} session key active`,
      description: 'Stored in browser memory only for this session.',
      variant: 'success',
    });
  };

  const handleTestKey = async () => {
    const candidate = keyInput.trim() || getKey(selectedKeyProvider) || '';
    if (!candidate) {
      toast({ title: 'Enter an API key to test', variant: 'error' });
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
          provider: selectedKeyProvider,
          ephemeralApiKey: candidate,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { ok: boolean; message: string };
        error?: { message: string };
      };
      if (json.ok && json.data?.ok) {
        toast({ title: 'Provider connection verified', variant: 'success' });
      } else {
        toast({
          title: 'Connection test failed',
          description: json.data?.message || json.error?.message || 'Invalid key or network error',
          variant: 'error',
        });
      }
    } finally {
      setTestingKey(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold">Workspace Settings</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Manage your profile, appearance, AI providers, and session-only API keys.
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

      {/* AI Providers & Model Selection */}
      <Card className="space-y-4">
        <h3 className="text-sm font-semibold">AI Providers &amp; Default Model</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Preferred Provider
            </label>
            <select
              value={preferredProvider}
              onChange={(e) => {
                const nextP = e.target.value as ProviderId;
                setPreferredProvider(nextP);
                const firstModel = SUPPORTED_MODELS.find((m) => m.provider === nextP);
                if (firstModel) setPreferredModel(firstModel.modelId);
              }}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="builtin">Built-in Academic Synthesizer</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="gemini">Google Gemini</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Default Model
            </label>
            <select
              value={preferredModel}
              onChange={(e) => setPreferredModel(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {SUPPORTED_MODELS.filter((m) => m.provider === preferredProvider).map(
                (m) => (
                  <option key={m.modelId} value={m.modelId}>
                    {m.label}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            variant="primary"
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

      {/* Session-Only API Keys */}
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold">AI Providers → API Keys (Session-Only)</h3>
          </div>
          <Badge variant="success">Never Persisted</Badge>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p>
            Keys entered here stay strictly in browser memory for your current session and are
            cleared on page reload. They are never saved to Firestore, localStorage, or server logs.
            When invoking a backend-proxied model, the key is transmitted ephemerally for that
            single request only.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PROVIDERS.map((p) => {
            const active = hasKey(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedKeyProvider(p.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  selectedKeyProvider === p.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-indigo-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {p.name}
                {active && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder={
                hasKey(selectedKeyProvider)
                  ? 'Active in session (enter new key to replace)'
                  : PROVIDERS.find((p) => p.id === selectedKeyProvider)?.placeholder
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
          <Button variant="primary" size="sm" onClick={handleSaveSessionKey}>
            Activate in Session
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={testingKey}
            onClick={handleTestKey}
          >
            {testingKey ? 'Testing…' : 'Test Key'}
          </Button>
          {hasKey(selectedKeyProvider) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearKey(selectedKeyProvider);
                toast({ title: 'Session key removed', variant: 'info' });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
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
          <Badge variant={driveAccessToken ? 'success' : 'default'}>
            {driveAccessToken ? 'Connected' : 'Not Connected'}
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
                    toast({
                      title: 'Google Drive connected for this session',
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
              {connectingDrive ? 'Connecting…' : 'Connect Google Drive'}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDriveAccessToken(null);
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
