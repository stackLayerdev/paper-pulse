'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bot, MessageSquare, Play, Settings2, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { AgentProfile } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AsyncEmptyState, AsyncErrorState, Skeleton } from '@/components/ui/skeleton';

export default function AgentsPage() {
  const router = useRouter();
  const { user, getIdToken } = useAuth();
  const { toast } = useToast();
  const [runningId, setRunningId] = React.useState<string | null>(null);

  const agentsQuery = useQuery({
    queryKey: ['agents', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ agents: AgentProfile[] }>('/api/agents', getIdToken),
  });

  const handleRunNow = async (agentId: string) => {
    setRunningId(agentId);
    try {
      const res = await apiFetch<{ runId: string }>('/api/runs', getIdToken, {
        method: 'POST',
        body: JSON.stringify({ agentId }),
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
      setRunningId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Bot className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.5} />
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em]">Agents</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Agents are data profiles executed by one generic runtime. Edit prompts, instructions, and tools.
            </p>
          </div>
        </div>
      </div>

      {agentsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : agentsQuery.isError ? (
        <AsyncErrorState
          title="Could not load agents"
          message={agentsQuery.error instanceof Error ? agentsQuery.error.message : 'Error'}
          onRetry={() => agentsQuery.refetch()}
        />
      ) : !agentsQuery.data?.agents.length ? (
        <AsyncEmptyState
          title="No agents found"
          description="Built-in agents will appear here automatically."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {agentsQuery.data.agents.map((agent) => (
            <Card key={agent.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <CardHeader>
                  <div>
                    <CardTitle>{agent.name}</CardTitle>
                    <CardDescription className="mt-1">{agent.description}</CardDescription>
                  </div>
                  <Badge variant={agent.output.type === 'report' ? 'accent' : 'outline'}>
                    {agent.output.type}
                  </Badge>
                </CardHeader>

                <div className="flex flex-wrap gap-1.5">
                  {agent.tools.map((t) => (
                    <Badge key={t} variant="outline" className="font-mono text-[11px]">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                {agent.output.type === 'report' && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={runningId === agent.id}
                    onClick={() => handleRunNow(agent.id)}
                  >
                    {runningId === agent.id ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                        Running…
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Run now
                      </>
                    )}
                  </Button>
                )}
                <Link
                  href={`/app/chat/${agent.id}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-3)]"
                >
                  <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Chat
                </Link>
                <Link
                  href={`/app/agents/${agent.id}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-3)]"
                >
                  <Settings2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Configure
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
