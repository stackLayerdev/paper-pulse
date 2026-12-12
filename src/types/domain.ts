export type ThemePreference = 'system' | 'dark' | 'light';

export type DriveExportFormat = 'gdoc' | 'pdf' | 'markdown';

export interface UserProfile {
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: number;
  timezone: string;
  onboardingCompleted?: boolean;
  onboardingDismissed?: boolean;
}

export interface TopicRule {
  keyword: string;
  weight: number; // 1 to 5
}

export interface UserSettings {
  gemini: {
    connected: boolean;
    selectedModel: string | null;
    lastValidatedAt: number | null;
    keyLast4: string | null;
  };
  drive: {
    connected: boolean;
    email: string | null;
    folderId: string | null;
    folderName: string | null;
    connectedAt: number | null;
    defaultFormat?: DriveExportFormat;
  };
  topics: TopicRule[];
  excludedKeywords: string[];
  sources: {
    arxivCategories: string[];
    huggingFaceDaily: boolean;
  };
  digest: {
    papersToRead: number; // 1 to 15
    maxPapersConsidered: number; // 10 to 200
    scheduleTime: string; // HH:mm
    timezone: string;
    enabled: boolean;
    autoSaveToDrive: boolean;
  };
  ui: {
    theme: ThemePreference;
  };
}

export interface UserDoc {
  profile: UserProfile;
  settings: UserSettings;
}

export interface AgentProfile {
  id: string;
  schemaVersion: 1;
  name: string;
  description: string;
  avatar?: string;
  systemPrompt: string;
  instructions: string;
  model: {
    useUserDefault: boolean;
    override?: string;
    temperature: number;
    maxOutputTokens: number;
  };
  tools: string[];
  limits: {
    maxSteps: number;
    maxToolCalls: number;
    timeoutMs: number;
  };
  trigger: {
    type: 'manual' | 'schedule' | 'chat';
    schedule?: {
      time: string;
      timezone: string;
    };
  };
  output: {
    type: 'report' | 'chat';
    template?: string;
  };
  builtin: boolean;
  createdBy: 'system' | 'user' | 'builder';
  createdAt: number;
  updatedAt: number;
  version: number;
}

export type RunStatus = 'queued' | 'running' | 'completed' | 'failed';
export type RunTrigger = 'manual' | 'schedule' | 'chat';

export interface RunRecord {
  id: string;
  agentId: string;
  agentName?: string;
  status: RunStatus;
  trigger: RunTrigger;
  idempotencyKey?: string;
  currentStage?: string;
  completedStages?: string[];
  startedAt: number;
  finishedAt?: number;
  stats: {
    considered: number;
    selected: number;
    tokensIn: number;
    tokensOut: number;
  };
  artifactId?: string;
  error?: string;
}

export type RunEventStatus = 'queued' | 'running' | 'done' | 'failed';

export interface RunEvent {
  id: string;
  ts: number;
  type: 'stage' | 'tool_call' | 'tool_result' | 'link_check' | 'error' | 'info';
  stepId: string;
  name: string;
  status: RunEventStatus;
  input?: unknown;
  output?: unknown;
  durationMs?: number;
}

export interface PaperLinks {
  abstract: string;
  pdf: string;
  html?: string;
  codeOrData?: string[];
}

export interface RunPaper {
  id: string;
  arxivId: string;
  title: string;
  authors: string[];
  abstract: string;
  categories: string[];
  publishedAt?: string;
  keywords: string[];
  score: number;
  scoreBreakdown: {
    topicScore: number;
    trendScore: number;
    hfBonus: number;
    matchedKeywords: Array<{ keyword: string; userWeight: number; trendScore: number }>;
  };
  selected: boolean;
  reason: string;
  readDepth: 'fulltext' | 'abstract-only';
  links: PaperLinks;
  hfUpvotes?: number;
}

export interface ArtifactRecord {
  id: string;
  runId: string;
  agentId: string;
  title: string;
  type: 'report';
  markdown: string;
  html: string;
  createdAt: number;
  drive?: {
    fileId: string;
    webViewLink: string;
    savedAt: number;
    format?: DriveExportFormat;
  };
}

export interface ConversationRecord {
  id: string;
  agentId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ToolCallTrace {
  id: string;
  name: string;
  status: 'running' | 'done' | 'failed';
  args?: Record<string, unknown>;
  result?: unknown;
  durationMs?: number;
}

export interface MessageRecord {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  toolCalls?: ToolCallTrace[];
  artifactIds?: string[];
  paperIds?: string[];
  feedback?: 'up' | 'down' | null;
  createdAt: number;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  gemini: {
    connected: false,
    selectedModel: null,
    lastValidatedAt: null,
    keyLast4: null,
  },
  drive: {
    connected: false,
    email: null,
    folderId: null,
    folderName: null,
    connectedAt: null,
    defaultFormat: 'gdoc',
  },
  topics: [
    { keyword: 'agents', weight: 5 },
    { keyword: 'reasoning', weight: 4 },
    { keyword: 'rag', weight: 3 },
  ],
  excludedKeywords: [],
  sources: {
    arxivCategories: ['cs.AI', 'cs.LG', 'cs.CL'],
    huggingFaceDaily: true,
  },
  digest: {
    papersToRead: 5,
    maxPapersConsidered: 100,
    scheduleTime: '07:30',
    timezone: 'UTC',
    enabled: false,
    autoSaveToDrive: false,
  },
  ui: {
    theme: 'dark',
  },
};
