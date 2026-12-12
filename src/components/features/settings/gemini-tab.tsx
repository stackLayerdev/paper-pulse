'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import type { GeminiModelInfo } from '@/lib/gemini/models';
import type { UserDoc, UserSettings } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

interface ModelsResponse {
  models: GeminiModelInfo[];
  selectedModel: string | null;
  missingSelectedModel: boolean;
}

export function GeminiSettingsTab({
  settings,
  onSettingsConfirmed,
}: {
  settings: UserSettings;
  onSettingsConfirmed: (doc: UserDoc) => void;
}) {
  const { getIdToken, refreshUserDoc } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [apiKeyInput, setApiKeyInput] = React.useState('');
  const [showKey, setShowKey] = React.useState(false);
  const [savingKey, setSavingKey] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const [savingModel, setSavingModel] = React.useState<string | null>(null);
  const [testingConn, setTestingConn] = React.useState(false);
  const [testResult, setTestResult] = React.useState<{
    model: string;
    latencyMs: number;
    reply: string;
  } | null>(null);
  const [keyError, setKeyError] = React.useState<string | null>(null);
  const [modelSearch, setModelSearch] = React.useState('');

  const modelsQuery = useQuery({
    queryKey: ['gemini-models', settings.gemini.connected, settings.gemini.keyLast4],
    enabled: settings.gemini.connected,
    queryFn: () => apiFetch<ModelsResponse>('/api/gemini/models', getIdToken),
    staleTime: 5 * 60 * 1000,
  });

  const confirmServerSettings = async () => {
    const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
    onSettingsConfirmed(confirmed);
    await refreshUserDoc();
    return confirmed;
  };

  const handleValidateAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setKeyError('Enter your Gemini API key first.');
      return;
    }

    setKeyError(null);
    setTestResult(null);
    setSavingKey(true);
    try {
      await apiFetch<{ gemini: UserSettings['gemini']; models: GeminiModelInfo[] }>(
        '/api/settings/gemini',
        getIdToken,
        {
          method: 'POST',
          body: JSON.stringify({ apiKey: trimmed }),
        }
      );
      setApiKeyInput('');
      setShowKey(false);
      await confirmServerSettings();
      await queryClient.invalidateQueries({ queryKey: ['gemini-models'] });
      toast({
        title: 'Gemini key validated and saved',
        description: 'Encrypted on the server and ready for runs and chat.',
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Failed to validate Gemini key.';
      setKeyError(msg);
      toast({ title: 'Gemini connection failed', description: msg, variant: 'error' });
    } finally {
      setSavingKey(false);
    }
  };

  const handleSelectModel = async (modelName: string) => {
    setSavingModel(modelName);
    setKeyError(null);
    try {
      await apiFetch<UserDoc>('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({ gemini: { selectedModel: modelName } }),
      });
      await confirmServerSettings();
      await queryClient.invalidateQueries({ queryKey: ['gemini-models'] });
      toast({ title: `Model saved: ${modelName}`, variant: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save model selection.';
      toast({ title: 'Could not save model', description: msg, variant: 'error' });
    } finally {
      setSavingModel(null);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setKeyError(null);
    setTestResult(null);
    try {
      const res = await apiFetch<{ ok: true; model: string; latencyMs: number; reply: string }>(
        '/api/settings/gemini/test',
        getIdToken,
        {
          method: 'POST',
          body: JSON.stringify({
            model: settings.gemini.selectedModel || undefined,
          }),
        }
      );
      setTestResult(res);
      toast({
        title: `Gemini responded in ${res.latencyMs}ms`,
        description: `Model: ${res.model}`,
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini test generation failed.';
      setKeyError(msg);
      toast({ title: 'Connection test failed', description: msg, variant: 'error' });
    } finally {
      setTestingConn(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setKeyError(null);
    setTestResult(null);
    try {
      await apiFetch('/api/settings/gemini', getIdToken, { method: 'DELETE' });
      await confirmServerSettings();
      queryClient.removeQueries({ queryKey: ['gemini-models'] });
      toast({ title: 'Gemini disconnected and secret deleted', variant: 'info' });
    } catch (err) {
      toast({
        title: 'Failed to disconnect Gemini',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleRefreshModels = async () => {
    try {
      const fresh = await apiFetch<ModelsResponse>('/api/gemini/models?refresh=true', getIdToken);
      queryClient.setQueryData(
        ['gemini-models', settings.gemini.connected, settings.gemini.keyLast4],
        fresh
      );
      toast({ title: `Loaded ${fresh.models.length} live Gemini models`, variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to refresh models',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const models = React.useMemo(
    () => modelsQuery.data?.models ?? [],
    [modelsQuery.data?.models]
  );
  const filteredModels = React.useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.displayName.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
    );
  }, [models, modelSearch]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--primary)]/12 text-[var(--primary)]">
              <KeyRound className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div>
              <CardTitle>Gemini API Key</CardTitle>
              <CardDescription>
                Encrypted at rest with AES-256-GCM on the server. Never returned to your browser.
              </CardDescription>
            </div>
          </div>
          <Badge variant={settings.gemini.connected ? 'success' : 'warning'}>
            {settings.gemini.connected
              ? `Connected (••••${settings.gemini.keyLast4 || '****'})`
              : 'Not connected'}
          </Badge>
        </CardHeader>

        <form onSubmit={handleValidateAndSave} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Input
                type={showKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  settings.gemini.connected
                    ? `Saved (••••${settings.gemini.keyLast4 || '****'}) — paste new key to replace`
                    : 'AIza...'
                }
                autoComplete="off"
                aria-label="Gemini API Key"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-2.5 top-2.5 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
            <Button type="submit" variant="primary" disabled={savingKey}>
              {savingKey ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  Validating…
                </>
              ) : (
                'Validate and save'
              )}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline"
            >
              Get a key from Google AI Studio
              <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
            </a>
            {settings.gemini.lastValidatedAt && (
              <span>
                Last validated {new Date(settings.gemini.lastValidatedAt).toLocaleString()}
              </span>
            )}
          </div>
        </form>

        {keyError && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-3 rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]"
          >
            <span>{keyError}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setKeyError(null)}
            >
              Dismiss
            </Button>
          </div>
        )}

        {settings.gemini.connected && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={testingConn || !settings.gemini.selectedModel}
                onClick={handleTestConnection}
              >
                {testingConn ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                    Testing…
                  </>
                ) : (
                  <>
                    <Zap className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} />
                    Test connection
                  </>
                )}
              </Button>
              {testResult && (
                <Badge variant="accent" className="font-mono">
                  <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                  {testResult.latencyMs}ms · {testResult.model}
                </Badge>
              )}
            </div>

            <Button
              variant="danger"
              size="sm"
              disabled={disconnecting}
              onClick={handleDisconnect}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              {disconnecting ? 'Disconnecting…' : 'Disconnect'}
            </Button>
          </div>
        )}
      </Card>

      {settings.gemini.connected && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Model Selection</CardTitle>
              <CardDescription>
                Fetched live from your Gemini key ({models.length} generateContent models).
              </CardDescription>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefreshModels}
              disabled={modelsQuery.isFetching}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${modelsQuery.isFetching ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              Refresh
            </Button>
          </CardHeader>

          {modelsQuery.data?.missingSelectedModel && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-[8px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-3 text-xs text-[var(--warning)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>
                Your previously selected model (
                <code className="font-mono">{settings.gemini.selectedModel}</code>) is no longer
                returned by Gemini. Please select an available model below.
              </span>
            </div>
          )}

          {modelsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : modelsQuery.isError ? (
            <div className="rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-4 text-sm text-[var(--danger)]">
              <p>
                {modelsQuery.error instanceof Error
                  ? modelsQuery.error.message
                  : 'Failed to load Gemini models.'}
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => modelsQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                Retry
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-faint)]"
                  strokeWidth={1.5}
                />
                <Input
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder="Search models (e.g. flash, pro, 2.5)…"
                  className="pl-9"
                  aria-label="Search Gemini models"
                />
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {filteredModels.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                    No models match &ldquo;{modelSearch}&rdquo;.
                  </p>
                ) : (
                  filteredModels.map((m) => {
                    const isSelected = settings.gemini.selectedModel === m.name;
                    return (
                      <button
                        key={m.name}
                        type="button"
                        disabled={savingModel === m.name}
                        onClick={() => handleSelectModel(m.name)}
                        className={`flex w-full items-start justify-between gap-3 rounded-[8px] border p-3 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[var(--primary)] bg-[var(--surface-3)]'
                            : 'border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-[var(--text)]">
                              {m.displayName}
                            </span>
                            {m.recommended && <Badge variant="accent">Recommended</Badge>}
                            {isSelected && <Badge variant="primary">Selected</Badge>}
                          </div>
                          <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
                            {m.name}
                          </p>
                          {m.description && (
                            <p className="mt-1 line-clamp-2 text-xs text-[var(--text-faint)]">
                              {m.description}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right font-mono text-[11px] text-[var(--text-muted)]">
                          <div>in: {(m.inputTokenLimit / 1000).toFixed(0)}k</div>
                          <div>out: {(m.outputTokenLimit / 1000).toFixed(0)}k</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
