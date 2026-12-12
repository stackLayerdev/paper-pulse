'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Loader2,
  MessageSquarePlus,
  Send,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { ConversationRecord, MessageRecord, UserDoc } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface LiveToolCall {
  stepId: string;
  name: string;
  status: string;
  input?: unknown;
  output?: unknown;
}

const SLASH_COMMANDS = ['/run digest', '/papers today', '/keywords'];

export default function AgentChatPage() {
  const params = useParams<{ agentId: string }>();
  const agentId = params.agentId || 'research-assistant';
  const { user, getIdToken } = useAuth();
  const settingsQuery = useQuery({
    queryKey: ['user-settings', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<UserDoc>('/api/settings', getIdToken),
  });
  const userDoc = settingsQuery.data;
  const { toast } = useToast();

  const [conversations, setConversations] = React.useState<ConversationRecord[]>([]);
  const [activeConvId, setActiveConvId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<MessageRecord[]>([]);
  const [search, setSearch] = React.useState('');
  const [input, setInput] = React.useState('');
  const [streaming, setStreaming] = React.useState(false);
  const [streamingText, setStreamingText] = React.useState('');
  const [liveTools, setLiveTools] = React.useState<LiveToolCall[]>([]);
  const [expandedTools, setExpandedTools] = React.useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  const geminiConnected = Boolean(userDoc?.settings.gemini.connected);

  const loadConversations = React.useCallback(async () => {
    if (!user) return;
    const res = await apiFetch<{ conversations: ConversationRecord[] }>(
      '/api/conversations',
      getIdToken,
    );
    setConversations(res.conversations);
    if (!activeConvId && res.conversations.length > 0) {
      setActiveConvId(res.conversations[0].id);
    }
  }, [activeConvId, getIdToken, user]);

  React.useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  React.useEffect(() => {
    if (!user || !activeConvId) {
      setMessages([]);
      return;
    }
    void apiFetch<{ messages: MessageRecord[] }>(
      `/api/conversations/${activeConvId}`,
      getIdToken,
    )
      .then((res) => setMessages(res.messages))
      .catch(() => setMessages([]));
  }, [activeConvId, getIdToken, user]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, liveTools]);

  const handleNewChat = async () => {
    const res = await apiFetch<{ conversation: ConversationRecord }>(
      '/api/conversations',
      getIdToken,
      {
        method: 'POST',
        body: JSON.stringify({ agentId }),
      },
    );
    setConversations((prev) => [res.conversation, ...prev]);
    setActiveConvId(res.conversation.id);
    setMessages([]);
  };

  const handleDeleteConv = async (convId: string) => {
    await apiFetch(`/api/conversations/${convId}`, getIdToken, { method: 'DELETE' });
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConvId === convId) {
      setActiveConvId(null);
      setMessages([]);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || streaming || !geminiConnected) return;

    let convId = activeConvId;
    if (!convId) {
      const created = await apiFetch<{ conversation: ConversationRecord }>(
        '/api/conversations',
        getIdToken,
        { method: 'POST', body: JSON.stringify({ agentId, title: text.slice(0, 60) }) },
      );
      convId = created.conversation.id;
      setConversations((prev) => [created.conversation, ...prev]);
      setActiveConvId(convId);
    }

    setInput('');
    setStreaming(true);
    setStreamingText('');
    setLiveTools([]);
    setMessages((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, role: 'user', content: text, createdAt: Date.now() },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const token = await getIdToken();
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ agentId, conversationId: convId, message: text }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`Chat request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const eventMatch = frame.match(/^event:\s*(.+)$/m);
          const dataMatch = frame.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;
          const eventName = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]) as Record<string, unknown>;

          if (eventName === 'token') {
            accumulated += String(payload.text ?? '');
            setStreamingText(accumulated);
          } else if (eventName === 'tool') {
            const ev = payload as unknown as LiveToolCall;
            setLiveTools((prev) => {
              const idx = prev.findIndex((t) => t.stepId === ev.stepId);
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = { ...copy[idx], ...ev };
                return copy;
              }
              return [...prev, ev];
            });
          } else if (eventName === 'error') {
            toast({
              title: 'Chat error',
              description: String(payload.message ?? 'Unknown error'),
              variant: 'error',
            });
          }
        }
      }

      if (convId) {
        const refreshed = await apiFetch<{ messages: MessageRecord[] }>(
          `/api/conversations/${convId}`,
          getIdToken,
        );
        setMessages(refreshed.messages);
      }
      void loadConversations();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        toast({
          title: 'Failed to send message',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      }
    } finally {
      setStreaming(false);
      setStreamingText('');
      setLiveTools([]);
      abortRef.current = null;
    }
  };

  const filteredConvs = conversations.filter(
    (c) => !search.trim() || c.title.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:flex-row">
      <aside className="flex w-full shrink-0 flex-col border-b border-[var(--border)] bg-[var(--surface-1)] p-3 md:w-64 md:border-b-0 md:border-r">
        <div className="mb-3 flex items-center gap-2">
          <Button variant="primary" size="sm" className="w-full" onClick={handleNewChat}>
            <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
            New chat
          </Button>
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search history…"
          className="mb-3 h-8 text-xs"
        />
        <div className="flex-1 space-y-1 overflow-y-auto">
          {filteredConvs.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center justify-between rounded-[8px] px-2.5 py-2 text-xs cursor-pointer ${
                activeConvId === c.id
                  ? 'bg-[var(--surface-3)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)]'
              }`}
              onClick={() => setActiveConvId(c.id)}
            >
              <span className="truncate">{c.title}</span>
              <button
                type="button"
                aria-label="Delete conversation"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDeleteConv(c.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {!geminiConnected && (
            <Card className="flex items-center justify-between border-[var(--warning)]/40 bg-[var(--warning)]/10 p-4 text-sm">
              <span>Connect your Gemini API key in Settings to enable chat.</span>
              <Link href="/app/settings?tab=gemini" className="font-medium text-[var(--primary)] underline">
                Connect Gemini
              </Link>
            </Card>
          )}

          {messages.length === 0 && !streaming && (
            <div className="mx-auto max-w-2xl space-y-6 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--primary)]/15 text-[var(--primary)]">
                <Bot className="h-6 w-6" strokeWidth={1.5} />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold tracking-[-0.02em]">{agentId}</h2>
                <p className="text-sm text-[var(--text-muted)]">
                  Ask about today&apos;s papers, run tools, or inspect equations.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  'Fetch today’s top AI papers and rank them',
                  'Summarize the top 3 papers on LLM agents',
                  'Explain FlashAttention-2 with equations',
                  '/run digest',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={!geminiConnected}
                    onClick={() => void handleSend(prompt)}
                    className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-3 text-left text-xs text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mx-auto max-w-3xl space-y-4" aria-live="polite">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-[12px] px-4 py-3 text-sm ${
                    m.role === 'user'
                      ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                      : 'border border-[var(--border)] bg-[var(--surface-1)] text-[var(--text)]'
                  }`}
                >
                  {m.role === 'assistant' ? (
                    <div className="prose-chat space-y-2">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {m.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  )}
                </div>

                {m.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(m.content);
                      setCopiedId(m.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    {copiedId === m.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    Copy
                  </button>
                )}
              </div>
            ))}

            {liveTools.map((tool) => {
              const open = Boolean(expandedTools[tool.stepId]);
              return (
                <Card key={tool.stepId} className="border-[var(--border)] bg-[var(--surface-2)] p-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedTools((prev) => ({ ...prev, [tool.stepId]: !prev[tool.stepId] }))
                    }
                    className="flex w-full items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 font-mono">
                      <Wrench className="h-3.5 w-3.5 text-[var(--accent)]" />
                      {tool.name}
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge variant={tool.status === 'done' ? 'success' : 'accent'}>
                        {tool.status}
                      </Badge>
                      {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                  {open && (
                    <pre className="mt-2 max-h-40 overflow-auto rounded bg-[var(--surface-1)] p-2 font-mono text-[11px] text-[var(--text-muted)]">
                      {JSON.stringify({ input: tool.input, output: tool.output }, null, 2)}
                    </pre>
                  )}
                </Card>
              );
            })}

            {streaming && streamingText && (
              <div className="max-w-[90%] rounded-[12px] border border-[var(--border)] bg-[var(--surface-1)] px-4 py-3 text-sm">
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                  {streamingText}
                </ReactMarkdown>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        <div className="border-t border-[var(--border)] bg-[var(--surface-1)] p-3 sm:p-4">
          <div className="mx-auto max-w-3xl space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {SLASH_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => setInput(cmd)}
                  className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {cmd}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={
                  geminiConnected
                    ? 'Ask a research question or type /run digest…'
                    : 'Connect Gemini in Settings to chat…'
                }
                disabled={!geminiConnected || streaming}
                rows={1}
                className="flex-1 resize-none rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              {streaming ? (
                <Button variant="danger" onClick={() => abortRef.current?.abort()}>
                  <Square className="h-4 w-4" />
                  Stop
                </Button>
              ) : (
                <Button
                  variant="primary"
                  disabled={!geminiConnected || !input.trim()}
                  onClick={() => void handleSend()}
                >
                  {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Send
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
