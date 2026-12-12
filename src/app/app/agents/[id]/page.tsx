'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bot, Loader2, Save } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { REGISTERED_TOOL_NAMES, type RegisteredToolName } from '@/lib/agents/schema';
import type { AgentProfile } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AsyncErrorState, Skeleton } from '@/components/ui/skeleton';

export default function AgentDetailPage() {
  const params = useParams<{ id: string }>();
  const agentId = params.id;
  const { user, getIdToken } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const agentQuery = useQuery({
    queryKey: ['agent', user?.uid, agentId],
    enabled: Boolean(user && agentId),
    queryFn: () => apiFetch<{ agent: AgentProfile }>(`/api/agents/${agentId}`, getIdToken),
  });

  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [systemPrompt, setSystemPrompt] = React.useState('');
  const [instructions, setInstructions] = React.useState('');
  const [tools, setTools] = React.useState<RegisteredToolName[]>([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const a = agentQuery.data?.agent;
    if (!a) return;
    setName(a.name);
    setDescription(a.description);
    setSystemPrompt(a.systemPrompt);
    setInstructions(a.instructions);
    setTools(a.tools as RegisteredToolName[]);
  }, [agentQuery.data?.agent]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiFetch<{ agent: AgentProfile }>(`/api/agents/${agentId}`, getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          description,
          systemPrompt,
          instructions,
          tools,
        }),
      });
      queryClient.setQueryData(['agent', user?.uid, agentId], res);
      toast({ title: `Saved (v${res.agent.version})`, variant: 'success' });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleTool = (toolName: RegisteredToolName, checked: boolean) => {
    setTools((prev) =>
      checked ? Array.from(new Set([...prev, toolName])) : prev.filter((t) => t !== toolName),
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/app/agents"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.5} />
            <h1 className="text-xl font-semibold tracking-[-0.02em]">
              {agentQuery.data?.agent.name || 'Agent Profile'}
            </h1>
            {agentQuery.data?.agent && (
              <Badge variant="outline" className="font-mono text-[11px]">
                v{agentQuery.data.agent.version}
              </Badge>
            )}
          </div>
        </div>

        <Button variant="primary" disabled={saving || agentQuery.isLoading} onClick={handleSave}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Saving…
            </>
          ) : (
            <>
              <Save className="h-4 w-4" strokeWidth={1.5} />
              Save profile
            </>
          )}
        </Button>
      </div>

      {agentQuery.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : agentQuery.isError || !agentQuery.data ? (
        <AsyncErrorState
          title="Could not load agent"
          message={agentQuery.error instanceof Error ? agentQuery.error.message : 'Error'}
          onRetry={() => agentQuery.refetch()}
        />
      ) : (
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="instructions">Instructions</TabsTrigger>
            <TabsTrigger value="tools">Tools</TabsTrigger>
            <TabsTrigger value="schedule">Schedule</TabsTrigger>
            <TabsTrigger value="output">Output</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Card className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="instructions">
            <Card className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  System Prompt
                </label>
                <textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={5}
                  className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 font-mono text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Step-by-step Instructions
                </label>
                <textarea
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  rows={7}
                  className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 font-mono text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="tools">
            <Card className="space-y-3">
              {REGISTERED_TOOL_NAMES.map((toolName) => {
                const enabled = tools.includes(toolName);
                return (
                  <div
                    key={toolName}
                    className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5"
                  >
                    <span className="font-mono text-xs text-[var(--text)]">{toolName}</span>
                    <Switch
                      checked={enabled}
                      onCheckedChange={(checked) => toggleTool(toolName, checked)}
                    />
                  </div>
                );
              })}
            </Card>
          </TabsContent>

          <TabsContent value="schedule">
            <Card className="space-y-2 text-sm text-[var(--text-muted)]">
              <p>
                Trigger type:{' '}
                <span className="font-mono text-[var(--text)]">
                  {agentQuery.data.agent.trigger.type}
                </span>
              </p>
              <p>
                Daily schedule time &amp; timezone are configured in{' '}
                <Link href="/app/settings?tab=schedule" className="text-[var(--primary)] underline">
                  Settings → Schedule
                </Link>
                .
              </p>
            </Card>
          </TabsContent>

          <TabsContent value="output">
            <Card className="space-y-2 text-sm text-[var(--text-muted)]">
              <p>
                Output format:{' '}
                <span className="font-mono text-[var(--text)]">
                  {agentQuery.data.agent.output.type}
                </span>
              </p>
              <p>
                Reports are deterministically composed with canonical source links and saved as
                artifacts.
              </p>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
