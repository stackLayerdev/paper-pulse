'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  Clock,
  FileText,
  HardDrive,
  KeyRound,
  Loader2,
  Play,
} from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { computeNextRunAt, formatNextRunLabel } from '@/lib/scheduler/next-run';
import type { RunRecord, UserDoc } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardPage() {
  const router = useRouter();
  const { user, getIdToken } = useAuth();
  const settingsQuery = useQuery({
    queryKey: ['user-settings', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<UserDoc>('/api/settings', getIdToken),
  });
  const userDoc = settingsQuery.data;
  const { toast } = useToast();
  const [running, setRunning] = React.useState(false);

  const runsQuery = useQuery({
    queryKey: ['runs', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ runs: RunRecord[] }>('/api/runs', getIdToken),
  });

  const handleRunNow = async () => {
    setRunning(true);
    try {
      const res = await apiFetch<{ runId: string }>('/api/runs', getIdToken, {
        method: 'POST',
        body: JSON.stringify({ agentId: 'daily-research-digest' }),
      });
      toast({ title: 'Daily digest completed', variant: 'success' });
      router.push(`/app/runs/${res.runId}`);
    } catch (err) {
      toast({
        title: 'Run failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setRunning(false);
    }
  };

  const settings = userDoc?.settings;
  const geminiConnected = Boolean(settings?.gemini.connected);
  const driveConnected = Boolean(settings?.drive.connected);
  const nextRun = settings
    ? computeNextRunAt(settings.digest.scheduleTime, settings.digest.timezone)
    : null;
  const latestRun = runsQuery.data?.runs[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Research Dashboard</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Your automated daily digest, tracked keywords, and latest artifacts.
          </p>
        </div>
        <Button variant="primary" disabled={running || !geminiConnected} onClick={handleRunNow}>
          {running ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Running…
            </>
          ) : (
            <>
              <Play className="h-4 w-4" strokeWidth={1.5} />
              Run now
            </>
          )}
        </Button>
      </div>

      {(!geminiConnected || !driveConnected) && (
        <Card className="space-y-3 border-[var(--primary)]/30 bg-[var(--surface-1)] p-5">
          <h2 className="text-sm font-semibold">Setup Checklist</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/app/settings?tab=gemini"
              className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs hover:bg-[var(--surface-3)]"
            >
              <span className="flex items-center gap-2 font-medium">
                <KeyRound className="h-4 w-4 text-[var(--primary)]" />
                Connect Gemini API key
              </span>
              {geminiConnected ? (
                <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
              ) : (
                <Badge variant="warning">Required</Badge>
              )}
            </Link>
            <Link
              href="/app/settings?tab=drive"
              className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs hover:bg-[var(--surface-3)]"
            >
              <span className="flex items-center gap-2 font-medium">
                <HardDrive className="h-4 w-4 text-[var(--primary)]" />
                Connect Google Drive
              </span>
              {driveConnected ? (
                <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
              ) : (
                <Badge variant="outline">Optional</Badge>
              )}
            </Link>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--primary)]" />
              <CardTitle>Today&apos;s Digest</CardTitle>
            </div>
            <Badge variant={settings?.digest.enabled ? 'success' : 'outline'}>
              {settings?.digest.enabled ? 'Scheduled' : 'Manual'}
            </Badge>
          </CardHeader>
          <CardDescription>
            {nextRun && settings
              ? `Next run: ${formatNextRunLabel(nextRun, settings.digest.timezone)}`
              : 'Configure your daily schedule in Settings.'}
          </CardDescription>
          {latestRun?.status === 'failed' && latestRun.error && (
            <p className="rounded-[8px] bg-[var(--danger)]/10 p-2.5 text-xs text-[var(--danger)]">
              Last run failed: {latestRun.error}
            </p>
          )}
          {latestRun?.artifactId && (
            <Link
              href={`/app/artifacts/${latestRun.artifactId}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)] hover:underline"
            >
              <FileText className="h-3.5 w-3.5" />
              Open latest report
            </Link>
          )}
        </Card>

        <Card className="space-y-3">
          <CardHeader>
            <CardTitle>Tracked Keywords</CardTitle>
            <Link href="/app/settings?tab=topics" className="text-xs text-[var(--primary)] hover:underline">
              Edit
            </Link>
          </CardHeader>
          <div className="flex flex-wrap gap-1.5">
            {(settings?.topics ?? []).map((t) => (
              <Badge key={t.keyword} variant="highlight">
                {t.keyword} · w{t.weight}
              </Badge>
            ))}
          </div>
        </Card>
      </div>

      <Card className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-semibold">Recent Runs</h2>
          </div>
          <Link href="/app/runs" className="text-xs text-[var(--primary)] hover:underline">
            View all
          </Link>
        </div>
        {runsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !runsQuery.data?.runs.length ? (
          <p className="text-xs text-[var(--text-muted)]">No runs recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {runsQuery.data.runs.slice(0, 5).map((r) => (
              <Link
                key={r.id}
                href={`/app/runs/${r.id}`}
                className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs hover:bg-[var(--surface-3)]"
              >
                <span className="font-medium">{r.agentId}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[var(--text-muted)]">
                    {r.stats.selected}/{r.stats.considered}
                  </span>
                  <Badge
                    variant={
                      r.status === 'completed' ? 'success' : r.status === 'failed' ? 'danger' : 'accent'
                    }
                  >
                    {r.status}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
