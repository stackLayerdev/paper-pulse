'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Hash,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Paperclip,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { useSessionApiKeys } from '@/components/providers/api-key-provider';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { MarkdownRenderer } from '@/components/workspace/markdown-renderer';
import { DocumentViewer } from '@/components/workspace/document-viewer';
import { SettingsPanel } from '@/components/workspace/settings-panel';
import { listSystemAgents, extractHashtagFromMessage } from '@/lib/agents/registry';
import { downloadResearchReportPdf } from '@/lib/documents/pdf';
import {
  createUserChat,
  deleteUserChat,
  deleteUserDocument,
  getUserDocument,
  listChatMessages,
  listUserChats,
  listUserDocuments,
  saveChatMessage,
  saveUserDocument,
  saveUserTask,
  updateUserChat,
} from '@/lib/firebase/workspace';
import { formatRelativeTime } from '@/lib/utils';
import type {
  AgentDefinition,
  ChatMessage,
  ChatRecord,
  DocumentRecord,
  ExecutionStage,
  ResearchPaper,
  ResearchReport,
  TaskRecord,
  TokenUsageSummary,
} from '@/types/domain';

type WorkspaceView = 'chat' | 'agents' | 'documents' | 'automations' | 'settings';

export function ChatWorkspace() {
  const { user, profile, signOut, getIdToken } = useAuth();
  const { getKey, hasKey, driveAccessToken } = useSessionApiKeys();
  const { toast } = useToast();
  const [driveFiles, setDriveFiles] = React.useState<
    Array<{ id: string; name: string; mimeType: string; webViewLink?: string }>
  >([]);
  const [loadingDriveFiles, setLoadingDriveFiles] = React.useState(false);

  const handlePullDriveFiles = async () => {
    if (!driveAccessToken) {
      toast({
        title: 'Connect Google Drive in Settings first',
        variant: 'info',
      });
      setView('settings');
      return;
    }
    setLoadingDriveFiles(true);
    try {
      const res = await fetch(
        'https://www.googleapis.com/drive/v3/files?fields=files(id,name,mimeType,webViewLink)&pageSize=20',
        { headers: { Authorization: `Bearer ${driveAccessToken}` } }
      );
      if (!res.ok) throw new Error(`Drive API returned HTTP ${res.status}`);
      const json = (await res.json()) as {
        files?: Array<{ id: string; name: string; mimeType: string; webViewLink?: string }>;
      };
      setDriveFiles(json.files || []);
      toast({
        title: `Loaded ${(json.files || []).length} Drive files`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Failed to pull files from Google Drive',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoadingDriveFiles(false);
    }
  };

  const agents = React.useMemo(() => listSystemAgents(), []);

  const [view, setView] = React.useState<WorkspaceView>('chat');
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);

  const [chats, setChats] = React.useState<ChatRecord[]>([]);
  const [activeChatId, setActiveChatId] = React.useState<string | null>(null);
  const [chatSearch, setChatSearch] = React.useState('');
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = React.useState(true);

  const [documents, setDocuments] = React.useState<DocumentRecord[]>([]);
  const [activeDocument, setActiveDocument] = React.useState<DocumentRecord | null>(null);
  const [rightPanelMode, setRightPanelMode] = React.useState<'none' | 'document' | 'settings'>(
    'none'
  );

  const [composerText, setComposerText] = React.useState('');
  const [attachedFileName, setAttachedFileName] = React.useState<string | null>(null);
  const [showHashtagMenu, setShowHashtagMenu] = React.useState(false);
  const [hashtagFilter, setHashtagFilter] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);

  const [deleteTargetChat, setDeleteTargetChat] = React.useState<ChatRecord | null>(null);
  const [renameTitle, setRenameTitle] = React.useState('');

  const activeChat = React.useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId]
  );

  // Initial load of chats and documents
  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoadingWorkspace(true);
      try {
        const [userChats, userDocs] = await Promise.all([
          listUserChats(user.uid),
          listUserDocuments(user.uid),
        ]);
        if (cancelled) return;
        setChats(userChats);
        setDocuments(userDocs);
        if (userChats.length > 0) {
          const urlChatId =
            typeof window !== 'undefined'
              ? new URLSearchParams(window.location.search).get('chat')
              : null;
          const matched = urlChatId ? userChats.find((c) => c.id === urlChatId) : null;
          setActiveChatId(matched ? matched.id : userChats[0]!.id);
        }
      } catch (err) {
        toast({
          title: 'Failed to load workspace data',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      } finally {
        if (!cancelled) setLoadingWorkspace(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, toast]);

  // Sync activeChatId to URL (?chat=<id>) and load messages
  React.useEffect(() => {
    if (typeof window !== 'undefined' && activeChatId) {
      const url = new URL(window.location.href);
      if (url.searchParams.get('chat') !== activeChatId) {
        url.searchParams.set('chat', activeChatId);
        window.history.replaceState({}, '', url.toString());
      }
    }
    if (!user || !activeChatId) {
      setMessages([]);
      return;
    }
    setRenameTitle(activeChat?.title || '');
    let cancelled = false;
    (async () => {
      try {
        const msgs = await listChatMessages(user.uid, activeChatId);
        if (!cancelled) setMessages(msgs);
      } catch {
        if (!cancelled) setMessages([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, activeChatId, activeChat?.title]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleNewChat = async (agent?: AgentDefinition) => {
    if (!user) return;
    const targetAgent = agent || agents[0]!;
    try {
      const created = await createUserChat(user.uid, {
        title: `${targetAgent.name} Chat`,
        agentId: targetAgent.id,
        agentName: targetAgent.name,
        agentHashtag: targetAgent.hashtag,
      });
      setChats((prev) => [created, ...prev]);
      setActiveChatId(created.id);
      setView('chat');
      setMobileSidebarOpen(false);
      setMessages([]);
    } catch (err) {
      toast({
        title: 'Could not create chat',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDeleteChat = async () => {
    if (!user || !deleteTargetChat) return;
    try {
      await deleteUserChat(user.uid, deleteTargetChat.id);
      setChats((prev) => prev.filter((c) => c.id !== deleteTargetChat.id));
      if (activeChatId === deleteTargetChat.id) {
        const remaining = chats.filter((c) => c.id !== deleteTargetChat.id);
        setActiveChatId(remaining[0]?.id || null);
      }
      setDeleteTargetChat(null);
      setRightPanelMode('none');
      toast({ title: 'Chat deleted', variant: 'info' });
    } catch (err) {
      toast({
        title: 'Failed to delete chat',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleTogglePin = async (chat: ChatRecord) => {
    if (!user) return;
    const nextPinned = !chat.pinned;
    await updateUserChat(user.uid, chat.id, { pinned: nextPinned });
    setChats((prev) =>
      prev
        .map((c) => (c.id === chat.id ? { ...c, pinned: nextPinned } : c))
        .sort((a, b) => (a.pinned === b.pinned ? b.updatedAt - a.updatedAt : a.pinned ? -1 : 1))
    );
  };

  const handleComposerChange = (val: string) => {
    setComposerText(val);
    const hashMatch = val.match(/(?:^|\s)#([a-z0-9_-]*)$/i);
    if (hashMatch) {
      setShowHashtagMenu(true);
      setHashtagFilter((hashMatch[1] || '').toLowerCase());
    } else {
      setShowHashtagMenu(false);
    }
  };

  const selectHashtagAgent = (agent: AgentDefinition) => {
    const replaced = composerText.replace(/(?:^|\s)#[a-z0-9_-]*$/i, (m) =>
      m.startsWith(' ') ? ` #${agent.hashtag} ` : `#${agent.hashtag} `
    );
    setComposerText(replaced);
    setShowHashtagMenu(false);
  };

  const handleOpenDocumentById = async (documentId: string) => {
    if (!user) return;
    const local = documents.find((d) => d.id === documentId);
    if (local) {
      setActiveDocument(local);
      setRightPanelMode('document');
      return;
    }
    const fetched = await getUserDocument(user.uid, documentId);
    if (fetched) {
      setActiveDocument(fetched);
      setRightPanelMode('document');
    } else {
      toast({ title: 'Document not found', variant: 'error' });
    }
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
  };

  const handleSendMessage = async (overridePrompt?: string) => {
    if (!user || sending) return;
    const rawPrompt = (overridePrompt ?? composerText).trim();
    if (!rawPrompt) return;

    let chat = activeChat;
    if (!chat) {
      chat = await createUserChat(user.uid);
      setChats((prev) => [chat!, ...prev]);
      setActiveChatId(chat.id);
    }

    const promptWithAttachment = attachedFileName
      ? `${rawPrompt}\n\n[Attached context file: ${attachedFileName}]`
      : rawPrompt;

    const detectedTag = extractHashtagFromMessage(rawPrompt);
    const targetAgent =
      agents.find((a) => a.hashtag === detectedTag) ||
      agents.find((a) => a.id === chat!.agentId) ||
      agents[0]!;

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `msg-${now}-u`,
      chatId: chat.id,
      ownerId: user.uid,
      role: 'user',
      content: promptWithAttachment,
      agentId: targetAgent.id,
      agentHashtag: targetAgent.hashtag,
      status: 'completed',
      createdAt: now,
    };

    const taskId = `task-${now}`;
    const assistantMsgId = `msg-${now}-a`;
    const initialStages: ExecutionStage[] =
      targetAgent.type === 'research'
        ? [
            { id: 'understand', label: 'Understanding topic', status: 'completed' },
            { id: 'search', label: 'Searching research sources', status: 'running' },
            { id: 'select', label: 'Selecting important papers', status: 'pending' },
            { id: 'analyze', label: 'Analyzing selected papers', status: 'pending' },
            { id: 'report', label: 'Generating report', status: 'pending' },
          ]
        : [{ id: 'respond', label: 'Generating response', status: 'running' }];

    const pendingAssistantMsg: ChatMessage = {
      id: assistantMsgId,
      chatId: chat.id,
      ownerId: user.uid,
      role: 'assistant',
      content: '',
      agentId: targetAgent.id,
      agentHashtag: targetAgent.hashtag,
      taskId,
      status: 'streaming',
      stages: initialStages,
      createdAt: now + 1,
    };

    setMessages((prev) => [...prev, userMsg, pendingAssistantMsg]);
    if (!overridePrompt) {
      setComposerText('');
      setAttachedFileName(null);
    }
    setSending(true);

    // Save user message & initial task
    await saveChatMessage(user.uid, chat.id, userMsg);
    const taskRecord: TaskRecord = {
      id: taskId,
      ownerId: user.uid,
      chatId: chat.id,
      agentId: targetAgent.id,
      trigger: 'manual',
      input: promptWithAttachment,
      status: 'running',
      stages: initialStages,
      retryCount: 0,
      idempotencyKey: `${chat.id}:${now}`,
      createdAt: now,
      updatedAt: now,
    };
    await saveUserTask(user.uid, taskRecord).catch(() => {});

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const token = await getIdToken();
      const provider = profile?.preferredProvider || 'builtin';
      const ephemeralKey =
        provider !== 'builtin' ? getKey(provider) : undefined;

      const res = await fetch('/api/agents/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          agentIdOrHashtag: targetAgent.hashtag,
          prompt: promptWithAttachment,
          resultCount: chat.settings?.resultCount ?? 8,
          provider,
          modelId: profile?.preferredModel,
          ephemeralApiKey: ephemeralKey,
        }),
        signal: controller.signal,
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          reply: string;
          stages: ExecutionStage[];
          report?: ResearchReport;
          markdownContent?: string;
          sources?: ResearchPaper[];
          usage?: TokenUsageSummary;
          documentCardData?: Omit<NonNullable<ChatMessage['documentCard']>, 'documentId'>;
        };
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || `Request failed (${res.status})`);
      }

      let savedDoc: DocumentRecord | null = null;
      if (json.data.report && json.data.markdownContent) {
        savedDoc = await saveUserDocument({
          uid: user.uid,
          chatId: chat.id,
          taskId,
          agentId: targetAgent.id,
          report: json.data.report,
          markdownContent: json.data.markdownContent,
        });
        setDocuments((prev) => [savedDoc!, ...prev]);
      }

      const completedMsg: ChatMessage = {
        ...pendingAssistantMsg,
        content: json.data.reply,
        status: 'completed',
        stages: json.data.stages,
        sources: json.data.sources,
        usage: json.data.usage,
        documentCard:
          savedDoc && json.data.documentCardData
            ? { ...json.data.documentCardData, documentId: savedDoc.id }
            : undefined,
      };

      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? completedMsg : m))
      );
      await saveChatMessage(user.uid, chat.id, completedMsg);

      const nextTitle =
        chat.messageCount === 0
          ? rawPrompt.replace(/#[a-z0-9_-]+/gi, '').trim().slice(0, 44) || chat.title
          : chat.title;

      await updateUserChat(user.uid, chat.id, {
        title: nextTitle,
        lastMessagePreview: json.data.reply.slice(0, 80),
        messageCount: chat.messageCount + 2,
      });

      setChats((prev) =>
        prev.map((c) =>
          c.id === chat!.id
            ? {
                ...c,
                title: nextTitle,
                lastMessagePreview: json.data!.reply.slice(0, 80),
                messageCount: c.messageCount + 2,
                updatedAt: Date.now(),
              }
            : c
        )
      );

      await saveUserTask(user.uid, {
        ...taskRecord,
        status: 'completed',
        stages: json.data.stages,
        documentId: savedDoc?.id,
        updatedAt: Date.now(),
        completedAt: Date.now(),
      }).catch(() => {});
    } catch (err) {
      const cancelled = err instanceof DOMException && err.name === 'AbortError';
      const errMessage = cancelled
        ? 'Generation stopped by user.'
        : err instanceof Error
          ? err.message
          : 'Execution failed.';

      const failedMsg: ChatMessage = {
        ...pendingAssistantMsg,
        status: cancelled ? 'cancelled' : 'failed',
        errorMessage: errMessage,
        content: errMessage,
      };
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? failedMsg : m))
      );
      await saveChatMessage(user.uid, chat.id, failedMsg).catch(() => {});
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const filteredChats = React.useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [chats, chatSearch]);

  const matchingHashtagAgents = React.useMemo(() => {
    return agents.filter(
      (a) =>
        a.hashtag.includes(hashtagFilter) ||
        a.name.toLowerCase().includes(hashtagFilter)
    );
  }, [agents, hashtagFilter]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] transition-transform md:static md:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm">PaperPulse</span>
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleNewChat()}
            aria-label="New Chat"
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </Button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 border-b border-[var(--border-subtle)] p-2">
          {[
            { id: 'chat', icon: MessageSquare, label: 'Chats' },
            { id: 'agents', icon: Bot, label: 'Agents' },
            { id: 'documents', icon: FolderOpen, label: 'Docs' },
            { id: 'settings', icon: Settings, label: 'Settings' },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = view === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  setView(nav.id as WorkspaceView);
                  setMobileSidebarOpen(false);
                }}
                className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-medium cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-indigo-300'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {nav.label}
              </button>
            );
          })}
        </div>

        {/* Search & Conversation List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <Input
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder="Search conversations…"
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="space-y-1">
            {loadingWorkspace ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />
              </div>
            ) : filteredChats.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
                No conversations yet. Click New Chat to begin.
              </p>
            ) : (
              filteredChats.map((c) => {
                const active = c.id === activeChatId && view === 'chat';
                return (
                  <div
                    key={c.id}
                    className={`group flex items-center justify-between rounded-xl px-2.5 py-2 transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChatId(c.id);
                        setView('chat');
                        setMobileSidebarOpen(false);
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        {c.pinned && <Pin className="h-3 w-3 shrink-0 text-indigo-400" />}
                        <span className="truncate text-xs font-medium">{c.title}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                        #{c.agentHashtag} · {formatRelativeTime(c.updatedAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePin(c)}
                      aria-label={c.pinned ? 'Unpin chat' : 'Pin chat'}
                      className="opacity-0 group-hover:opacity-100 rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Pin className="h-3 w-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Automations nav item (clearly marked Planned) */}
          <button
            type="button"
            onClick={() => {
              setView('automations');
              setMobileSidebarOpen(false);
            }}
            className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              Automations
            </span>
            <Badge variant="default">v2.0</Badge>
          </button>
        </div>

        {/* User Footer */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] p-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">{profile?.displayName || 'Researcher'}</p>
            <p className="truncate text-[11px] text-[var(--text-muted)]">{profile?.email}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => signOut()}
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            {view === 'chat' ? (
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="truncate text-sm font-semibold">
                  {activeChat?.title || 'Select or start a chat'}
                </h1>
                {activeChat && (
                  <>
                    <Badge variant="accent">#{activeChat.agentHashtag}</Badge>
                    <span
                      className="hidden sm:inline font-mono text-[10px] text-[var(--text-muted)]"
                      title={`Unique Chat ID: ${activeChat.id}`}
                    >
                      {activeChat.id.slice(0, 8)}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <h1 className="text-sm font-semibold capitalize">{view}</h1>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setView('settings')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              title="Configure Gemini & Google Drive in Settings"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hasKey('gemini') ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              Gemini
              <span className="text-[var(--border-strong)]">|</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  driveAccessToken ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              Drive
            </button>
            {view === 'chat' && activeChat && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setRightPanelMode((m) => (m === 'settings' ? 'none' : 'settings'))
                }
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span className="hidden sm:inline">Chat Settings</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setView('settings')}
              aria-label="Open Workspace Settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Body */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
            {view === 'agents' && (
              <div className="mx-auto w-full max-w-4xl p-4 sm:p-6 space-y-5">
                <div>
                  <h2 className="text-xl font-bold">Agent Directory</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Launch an agent into a new conversation or mention its #hashtag in any chat.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {agents.map((agent) => (
                    <Card key={agent.id} className="flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-indigo-400">
                              <BookOpen className="h-4 w-4" />
                            </span>
                            <div>
                              <h3 className="text-sm font-semibold">{agent.name}</h3>
                              <p className="text-xs text-indigo-400">#{agent.hashtag}</p>
                            </div>
                          </div>
                          <Badge variant="success">Available</Badge>
                        </div>
                        <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {agent.description}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex justify-end">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleNewChat(agent)}
                        >
                          Start Chat
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {view === 'documents' && (
              <div className="mx-auto w-full max-w-4xl p-4 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">Document Library</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Private research reports generated in your conversations &amp; Google Drive files.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={loadingDriveFiles}
                    onClick={handlePullDriveFiles}
                  >
                    {loadingDriveFiles ? 'Pulling…' : 'Pull from Google Drive'}
                  </Button>
                </div>

                {driveFiles.length > 0 && (
                  <Card className="p-4 space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                      Google Drive Files ({driveFiles.length})
                    </h3>
                    <div className="space-y-1.5">
                      {driveFiles.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium">{f.name}</span>
                          {f.webViewLink && (
                            <a
                              href={f.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-300 hover:underline shrink-0 ml-2"
                            >
                              Open in Drive
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
                {documents.length === 0 ? (
                  <Card className="py-12 text-center">
                    <FileText className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
                    <p className="mt-3 text-sm font-medium">No documents yet</p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Run a #research query in chat to generate your first report.
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-3">
                    {documents.map((doc) => (
                      <Card
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold">{doc.title}</h3>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {doc.report.selectedPapers.length} papers ·{' '}
                            {new Date(doc.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setActiveDocument(doc);
                              setRightPanelMode('document');
                              setView('chat');
                            }}
                          >
                            Open
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => downloadResearchReportPdf(doc.report)}
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              if (!user) return;
                              await deleteUserDocument(user.uid, doc.id);
                              setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
                              toast({ title: 'Document deleted', variant: 'info' });
                            }}
                            aria-label="Delete document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {view === 'automations' && (
              <div className="mx-auto w-full max-w-2xl p-6">
                <Card className="p-7 text-center space-y-3">
                  <Clock className="mx-auto h-9 w-9 text-amber-400" />
                  <Badge variant="warning">Planned — Version 2.0</Badge>
                  <h2 className="text-xl font-bold">Scheduled &amp; Triggered Automations</h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Durable scheduled research digests and webhook-triggered workflows are planned
                    for Version 2.0 alongside the public Agent Builder. Session-only user API keys
                    are never persisted for unattended background jobs.
                  </p>
                </Card>
              </div>
            )}

            {view === 'settings' && <SettingsPanel />}

            {view === 'chat' && (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                  {messages.length === 0 ? (
                    <div className="mx-auto max-w-xl py-16 text-center space-y-4">
                      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-indigo-400">
                        <Sparkles className="h-6 w-6" />
                      </span>
                      <h2 className="text-xl font-semibold">
                        Start a Research Conversation
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)]">
                        Type <code className="text-indigo-300">#research</code> followed by your
                        topic, or try the example below.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setComposerText(
                            '#research Find the major research papers about retrieval-augmented generation and summarize the key developments.'
                          )
                        }
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        &ldquo;#research Find the major research papers about retrieval-augmented
                        generation…&rdquo;
                      </button>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${
                          msg.role === 'user' ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <div
                          className={`max-w-3xl rounded-2xl p-4 ${
                            msg.role === 'user'
                              ? 'bg-[var(--accent)] text-white rounded-br-sm'
                              : 'w-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
                          }`}
                        >
                          {msg.role === 'assistant' && (
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-indigo-400">
                                  #{msg.agentHashtag || 'agent'}
                                </span>
                                {msg.usage && (
                                  <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                                    {msg.usage.totalTokens.toLocaleString()} tokens · ~$
                                    {msg.usage.estimatedCostUsd.toFixed(4)}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                {msg.status === 'completed' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(msg.content);
                                      toast({ title: 'Copied to clipboard', variant: 'info' });
                                    }}
                                    className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                    aria-label="Copy message"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {msg.status === 'failed' && (
                                  <button
                                    type="button"
                                    onClick={() => handleSendMessage()}
                                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-amber-400 hover:bg-[var(--bg-elevated)] cursor-pointer"
                                  >
                                    <RefreshCw className="h-3 w-3" /> Retry
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Execution Stages */}
                          {msg.stages && msg.stages.length > 0 && msg.status === 'streaming' && (
                            <div className="mb-3 space-y-1.5 rounded-xl bg-[var(--bg-elevated)] p-3">
                              {msg.stages.map((st) => (
                                <div
                                  key={st.id}
                                  className="flex items-center gap-2 text-xs text-[var(--text-secondary)]"
                                >
                                  {st.status === 'completed' ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                  ) : st.status === 'running' ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                                  ) : (
                                    <span className="h-3.5 w-3.5 rounded-full border border-[var(--border-strong)]" />
                                  )}
                                  <span>{st.label}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {msg.role === 'user' ? (
                            <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                          ) : msg.content ? (
                            <MarkdownRenderer content={msg.content} />
                          ) : null}

                          {/* Document Card */}
                          {msg.documentCard && (
                            <div className="mt-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="flex items-start gap-2.5">
                                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
                                  <div>
                                    <h4 className="text-sm font-semibold">
                                      {msg.documentCard.title}
                                    </h4>
                                    <p className="text-xs text-[var(--text-muted)]">
                                      {msg.documentCard.paperCount} selected papers · Verified
                                      sources
                                    </p>
                                  </div>
                                </div>
                                <Badge variant="success">Saved</Badge>
                              </div>

                              <div className="mt-3 flex flex-wrap gap-2">
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() =>
                                    handleOpenDocumentById(msg.documentCard!.documentId)
                                  }
                                >
                                  Open Document
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={async () => {
                                    if (!user) return;
                                    const d =
                                      documents.find(
                                        (x) => x.id === msg.documentCard!.documentId
                                      ) ||
                                      (await getUserDocument(
                                        user.uid,
                                        msg.documentCard!.documentId
                                      ));
                                    if (d) downloadResearchReportPdf(d.report);
                                  }}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Download PDF
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    handleOpenDocumentById(msg.documentCard!.documentId)
                                  }
                                >
                                  View Sources
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer */}
                <div className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 p-3 sm:p-4">
                  {/* Hashtag Suggestion Menu */}
                  {showHashtagMenu && (
                    <div className="absolute bottom-full left-4 right-4 mb-2 max-w-md rounded-xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-1.5 shadow-2xl">
                      <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Select Agent
                      </p>
                      {matchingHashtagAgents.length === 0 ? (
                        <p className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
                          No matching agents
                        </p>
                      ) : (
                        matchingHashtagAgents.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => selectHashtagAgent(a)}
                            className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--bg-elevated)] cursor-pointer"
                          >
                            <div className="flex items-start gap-2">
                              <Hash className="mt-0.5 h-4 w-4 text-indigo-400" />
                              <div>
                                <p className="text-xs font-semibold">
                                  {a.name}{' '}
                                  <span className="text-indigo-400">#{a.hashtag}</span>
                                </p>
                                <p className="text-[11px] text-[var(--text-secondary)]">
                                  {a.description}
                                </p>
                              </div>
                            </div>
                            <Badge variant="success">Available</Badge>
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {attachedFileName && (
                    <div className="mb-2 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>{attachedFileName}</span>
                      <button
                        type="button"
                        onClick={() => setAttachedFileName(null)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="mx-auto flex max-w-4xl items-end gap-2"
                  >
                    <label
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      title="Attach reference file"
                    >
                      <Paperclip className="h-4 w-4" />
                      <input
                        type="file"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setAttachedFileName(f.name);
                        }}
                      />
                    </label>
                    <textarea
                      rows={1}
                      value={composerText}
                      onChange={(e) => handleComposerChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder="Type #research and your topic, or ask a question…"
                      className="max-h-36 min-h-10 flex-1 resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    {sending ? (
                      <Button
                        type="button"
                        variant="danger"
                        size="icon"
                        onClick={handleStopGeneration}
                        aria-label="Stop generation"
                      >
                        <Square className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        type="submit"
                        variant="primary"
                        size="icon"
                        disabled={!composerText.trim()}
                        aria-label="Send message"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    )}
                  </form>
                </div>
              </>
            )}
          </main>

          {/* Contextual Right Panel */}
          {rightPanelMode === 'document' && activeDocument && (
            <aside className="fixed inset-0 z-40 border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)] lg:static lg:w-[480px] xl:w-[560px]">
              <DocumentViewer
                document={activeDocument}
                onClose={() => setRightPanelMode('none')}
              />
            </aside>
          )}

          {rightPanelMode === 'settings' && activeChat && (
            <aside className="fixed inset-y-0 right-0 z-40 w-80 border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 lg:static overflow-y-auto space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Chat Settings</h3>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setRightPanelMode('none')}
                  aria-label="Close panel"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-[var(--text-secondary)]">
                  Chat Title
                </label>
                <div className="flex gap-2">
                  <Input
                    value={renameTitle}
                    onChange={(e) => setRenameTitle(e.target.value)}
                  />
                  <Button
                    size="icon"
                    variant="secondary"
                    onClick={async () => {
                      if (!user || !renameTitle.trim()) return;
                      await updateUserChat(user.uid, activeChat.id, {
                        title: renameTitle.trim(),
                      });
                      setChats((prev) =>
                        prev.map((c) =>
                          c.id === activeChat.id
                            ? { ...c, title: renameTitle.trim() }
                            : c
                        )
                      );
                      toast({ title: 'Chat renamed', variant: 'success' });
                    }}
                    aria-label="Save title"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-[var(--text-secondary)]">
                  Papers per Research Report ({activeChat.settings?.resultCount ?? 8})
                </label>
                <input
                  type="range"
                  min={5}
                  max={12}
                  value={activeChat.settings?.resultCount ?? 8}
                  onChange={async (e) => {
                    if (!user) return;
                    const count = parseInt(e.target.value, 10);
                    const nextSettings = { ...activeChat.settings, resultCount: count };
                    await updateUserChat(user.uid, activeChat.id, {
                      settings: nextSettings,
                    });
                    setChats((prev) =>
                      prev.map((c) =>
                        c.id === activeChat.id ? { ...c, settings: nextSettings } : c
                      )
                    );
                  }}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full"
                  onClick={() => setDeleteTargetChat(activeChat)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Conversation
                </Button>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTargetChat)}
        onClose={() => setDeleteTargetChat(null)}
        title="Delete Conversation?"
        description="This permanently removes the chat and all its messages from your account."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteTargetChat(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteChat}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
