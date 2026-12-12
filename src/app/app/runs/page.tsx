'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Activity, Loader2, Play } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { RunRecord } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AsyncEmptyState, AsyncErrorState, Skeleton } from '@/components/ui/skeleton';

export default function RunsPage() {
  const router = useRouter();
  const { user, getIdToken } = useAuth();
  const { toast } = useToast();
  const [starting, setStarting] = React.useState(false);

  const runsQuery = useQuery({
    queryKey: ['runs', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ runs: RunRecord[] }>('/api/runs', getIdToken),
  });

  const handleRunNow = async () => {
    setStarting(true);
    try {
      const res = await apiFetch<{ runId: string }>('/api/runs', getIdToken, {
        method: 'POST',
        body: JSON.stringify({ agentId: 'daily-research-digest' }),
      });
      toast({ title: 'Run completed', variant: 'success' });
      router.push(`/app/runs/${res.runId}`);
    } catch (err) {
      toast({
        title: 'Run failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Activity className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.5} />
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em]">Runs</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Live execution timelines, ranked paper scores, and generated artifacts.
            </p>
          </div>
        </div>
        <Button variant="primary" disabled={starting} onClick={handleRunNow}>
          {starting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Running…
            </>
          ) : (
            <>
              <Play className="h-4 w-4" strokeWidth={1.5} />
              Run Daily Digest
            </>
          )}
        </Button>
      </div>

      {runsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : runsQuery.isError ? (
        <AsyncErrorState
          title="Could not load runs"
          message={runsQuery.error instanceof Error ? runsQuery.error.message : 'Error'}
          onRetry={() => runsQuery.refetch()}
        />
      ) : !runsQuery.data?.runs.length ? (
        <AsyncEmptyState
          title="No runs yet"
          description="Click Run Daily Digest to collect today's papers and generate your first report."
        />
      ) : (
        <div className="space-y-3">
          {runsQuery.data.runs.map((run) => {
            const durationSec = run.finishedAt
              ? Math.max(1, Math.round((run.finishedAt - run.startedAt) / 1000))
              : null;
            return (
              <Link key={run.id} href={`/app/runs/${run.id}`} className="block">
                <Card className="flex flex-wrap items-center justify-between gap-4 p-4 transition-colors hover:bg-[var(--surface-2)]">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{run.agentId}</span>
                      <Badge
                        variant={
                          run.status === 'completed'
                            ? 'success'
                            : run.status === 'failed'
                              ? 'danger'
                              : 'accent'
                        }
                      >
                        {run.status}
                      </Badge>
                      <Badge variant="outline">{run.trigger}</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Started {new Date(run.startedAt).toLocaleString()}
                      {durationSec !== null ? ` · ${durationSec}s` : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs text-[var(--text-muted)]">
                    {run.stats.selected} / {run.stats.considered} papers read
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
