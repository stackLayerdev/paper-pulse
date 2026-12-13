'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signInWithPopup } from 'firebase/auth';
import { AlertCircle, CheckCircle2, ExternalLink, HardDrive, Loader2, Unplug } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { DriveExportFormat, UserDoc, UserSettings } from '@/types/domain';
import {
  getFirebaseAuth,
  createGoogleAuthProvider,
  getGoogleDriveAccessToken,
} from '@/lib/firebase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function DriveSettingsTab({
  settings,
  onSettingsConfirmed,
  returnTo = 'settings',
}: {
  settings: UserSettings;
  onSettingsConfirmed: (doc: UserDoc) => void;
  returnTo?: 'settings' | 'onboarding';
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { getIdToken, refreshUserDoc } = useAuth();
  const { toast } = useToast();

  const [format, setFormat] = React.useState<DriveExportFormat>(
    settings.drive.defaultFormat || 'gdoc'
  );
  const [savingFormat, setSavingFormat] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const [callbackError, setCallbackError] = React.useState<string | null>(null);
  const handledCallbackRef = React.useRef(false);

  React.useEffect(() => {
    setFormat(settings.drive.defaultFormat || 'gdoc');
  }, [settings.drive.defaultFormat]);

  React.useEffect(() => {
    if (handledCallbackRef.current) return;
    const driveStatus = searchParams.get('drive');
    const driveError = searchParams.get('drive_error');
    if (!driveStatus && !driveError) return;
    handledCallbackRef.current = true;

    if (driveStatus === 'connected') {
      setCallbackError(null);
      toast({
        title: 'Google Drive connected',
        description: 'Reports will save into your "PaperPilot Reports" folder.',
        variant: 'success',
      });
      void apiFetch<UserDoc>('/api/settings', getIdToken)
        .then((confirmed) => {
          onSettingsConfirmed(confirmed);
          return refreshUserDoc();
        })
        .catch(() => undefined);
    } else if (driveError) {
      setCallbackError(driveError);
      toast({
        title: 'Google Drive connection failed',
        description: driveError,
        variant: 'error',
      });
    }

    const cleanPath =
      returnTo === 'onboarding' ? '/app/onboarding?step=2' : '/app/settings?tab=drive';
    router.replace(cleanPath, { scroll: false });
  }, [getIdToken, onSettingsConfirmed, refreshUserDoc, returnTo, router, searchParams, toast]);

  const handleConnect = async () => {
    setConnecting(true);
    setCallbackError(null);
    try {
      const auth = getFirebaseAuth();
      const provider = createGoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const accessToken = getGoogleDriveAccessToken(cred);
      if (!accessToken) {
        throw new Error('No Google Drive access token was returned. Please try again.');
      }
      await apiFetch<{ connected: boolean; email: string; folderId: string; folderName: string }>(
        '/api/google/drive/connect',
        getIdToken,
        { method: 'POST', body: JSON.stringify({ accessToken }) }
      );
      const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
      onSettingsConfirmed(confirmed);
      await refreshUserDoc();
      toast({
        title: 'Google Drive connected',
        description: 'Reports will save into your "PaperPilot Reports" folder.',
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to connect Google Drive.';
      setCallbackError(message);
      toast({
        title: 'Could not connect Google Drive',
        description: message,
        variant: 'error',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setCallbackError(null);
    try {
      await apiFetch<{ user: UserDoc }>('/api/google/drive/disconnect', getIdToken, {
        method: 'POST',
      });
      const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
      onSettingsConfirmed(confirmed);
      await refreshUserDoc();
      toast({ title: 'Google Drive disconnected', variant: 'info' });
    } catch (err) {
      toast({
        title: 'Failed to disconnect Google Drive',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSaveFormat = async (next: DriveExportFormat) => {
    setFormat(next);
    setSavingFormat(true);
    try {
      await apiFetch<UserDoc>('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({ drive: { defaultFormat: next } }),
      });
      const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
      onSettingsConfirmed(confirmed);
      await refreshUserDoc();
      toast({ title: 'Drive export format saved', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to update Drive format',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingFormat(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--primary)]/12 text-[var(--primary)]">
              <HardDrive className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div>
              <CardTitle>Google Drive Export</CardTitle>
              <CardDescription>
                Connects through your Firebase Google Sign-In (drive.file scope) so you can save
                reports to Drive when you click Save. Firebase tokens cannot be refreshed
                server-side, so scheduled/background digest runs never export to Drive.
              </CardDescription>
            </div>
          </div>
          <Badge variant={settings.drive.connected ? 'success' : 'outline'}>
            {settings.drive.connected ? 'Connected' : 'Not connected'}
          </Badge>
        </CardHeader>

        {callbackError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[8px] border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <div>
              <p className="font-medium">Google Drive connection error</p>
              <p className="mt-0.5 opacity-90">{callbackError}</p>
            </div>
          </div>
        )}

        {settings.drive.connected ? (
          <div className="flex flex-col gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs text-[var(--text-muted)]">
              <div className="flex items-center gap-1.5 text-[var(--text)] font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                Connected to Google Drive
              </div>
              <p>
                Account:{' '}
                <span className="text-[var(--text)]">{settings.drive.email || 'Google Account'}</span>
              </p>
              <p>
                Folder:{' '}
                <span className="text-[var(--text)]">
                  {settings.drive.folderName || 'PaperPilot Reports'}
                </span>
              </p>
              {settings.drive.connectedAt && (
                <p>
                  Connected on{' '}
                  <span className="text-[var(--text)]">
                    {new Date(settings.drive.connectedAt).toLocaleString()}
                  </span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {settings.drive.folderId && (
                <a
                  href={`https://drive.google.com/drive/folders/${encodeURIComponent(settings.drive.folderId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] px-3 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-3)]"
                >
                  Open folder
                  <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                </a>
              )}
              <Button
                variant="danger"
                size="sm"
                disabled={disconnecting}
                onClick={handleDisconnect}
              >
                {disconnecting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                    Disconnecting…
                  </>
                ) : (
                  <>
                    <Unplug className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Disconnect
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs text-[var(--text-muted)]">
              <p className="font-medium text-[var(--text)]">
                Connect your Google Drive to export digest reports
              </p>
              <p>
                PaperPilot can only access files it creates inside the{' '}
                <span className="text-[var(--text)]">&ldquo;PaperPilot Reports&rdquo;</span> folder.
              </p>
            </div>
            <Button
              variant="primary"
              disabled={connecting}
              onClick={handleConnect}
              className="shrink-0"
            >
              {connecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  Redirecting…
                </>
              ) : (
                <>
                  <HardDrive className="h-4 w-4" strokeWidth={1.5} />
                  Connect Google Drive
                </>
              )}
            </Button>
          </div>
        )}

        <div className="border-t border-[var(--border)] pt-4">
          <p className="mb-2 text-sm font-medium">Default Export Format</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { id: 'gdoc', label: 'Google Doc', desc: 'Native editable doc' },
              { id: 'pdf', label: 'PDF', desc: 'Print-ready report' },
              { id: 'markdown', label: 'Markdown', desc: 'Plain .md file' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={savingFormat}
                onClick={() => handleSaveFormat(opt.id as DriveExportFormat)}
                className={`rounded-[8px] border p-3 text-left transition-colors cursor-pointer ${
                  format === opt.id
                    ? 'border-[var(--primary)] bg-[var(--surface-3)]'
                    : 'border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{opt.label}</span>
                  {savingFormat && format === opt.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
