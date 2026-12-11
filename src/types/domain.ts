export type AgentLifecycleStatus =
  | 'draft'
  | 'configuring'
  | 'testing'
  | 'ready'
  | 'published'
  | 'paused'
  | 'disabled';

export type AgentVisibility = 'system' | 'private' | 'shared';

export type AgentType = 'research' | 'assistant' | 'document' | 'automation' | 'custom';

export type ProviderId = 'gemini' | 'builtin';

export interface ModelConfig {
  provider: ProviderId;
  modelId: string;
  temperature?: number;
  maxTokens?: number;
  fallbackProvider?: ProviderId;
  fallbackModelId?: string;
}

export interface AgentMemorySettings {
  mode: 'session' | 'conversation' | 'persistent';
  maxContextMessages: number;
}

export interface AgentTriggerSettings {
  manual: boolean;
  hashtag: boolean;
  scheduled: boolean;
  webhook: boolean;
  cronExpression?: string;
}

export interface AgentOutputCapabilities {
  markdown: boolean;
  structuredReport: boolean;
  pdfExport: boolean;
  citations: boolean;
}

export interface AgentAuthorizationPolicy {
  requireAuth: boolean;
  allowedRoles: Array<'user' | 'admin'>;
  allowUserApiKeys: boolean;
  allowExternalNetwork: boolean;
}

export interface AgentDefinition {
  id: string;
  hashtag: string;
  name: string;
  description: string;
  icon: string;
  ownerId: string; // 'system' for platform agents or uid for user-created agents
  type: AgentType;
  systemInstructions: string;
  model: ModelConfig;
  skills: string[]; // skill IDs
  availableTools: string[];
  allowedIntegrations: string[];
  memory: AgentMemorySettings;
  triggers: AgentTriggerSettings;
  output: AgentOutputCapabilities;
  authorization: AgentAuthorizationPolicy;
  version: number;
  status: AgentLifecycleStatus;
  visibility: AgentVisibility;
  createdAt: number;
  updatedAt: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'user' | 'admin';
  onboardingCompleted: boolean;
  interests: string[];
  preferredProvider: ProviderId;
  preferredModel: string;
  theme: 'dark' | 'light';
  createdAt: number;
  updatedAt: number;
}

export interface ChatRecord {
  id: string;
  ownerId: string;
  title: string;
  agentId: string;
  agentName: string;
  agentHashtag: string;
  pinned: boolean;
  lastMessagePreview: string;
  messageCount: number;
  settings: {
    resultCount: number;
    includeFoundational: boolean;
    autoSaveDocuments: boolean;
  };
  createdAt: number;
  updatedAt: number;
}

export interface ResearchPaper {
  id: string;
  title: string;
  authors: string[];
  year: number;
  venue: string;
  citationCount: number;
  doi?: string;
  url: string;
  pdfUrl?: string;
  abstract?: string;
  sourceProvider: 'openalex' | 'semantic_scholar' | 'crossref' | 'arxiv';
  relevanceScore: number;
  significanceScore: number;
  combinedScore: number;
  fullTextAvailable: boolean;
  keyFindings?: string;
  methodology?: string;
  limitations?: string;
}

export interface ResearchReport {
  title: string;
  originalQuery: string;
  scopeAndKeywords: string[];
  executiveSummary: string;
  selectedPapers: ResearchPaper[];
  comparisonSummary: string;
  researchGaps: string[];
  conclusions: string[];
  references: Array<{
    index: number;
    citation: string;
    url: string;
    doi?: string;
  }>;
  generatedAt: number;
  analysisBasis: 'abstract_and_metadata' | 'mixed_full_text_and_abstract';
}

export interface DocumentCardData {
  documentId: string;
  title: string;
  paperCount: number;
  summary: string;
  findingsPreview: string[];
  gapsPreview: string[];
  format: 'markdown_pdf';
  createdAt: number;
}

export interface ExecutionStage {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  detail?: string;
}

export interface TokenUsageSummary {
  provider: ProviderId;
  modelId: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  ownerId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  agentId?: string;
  agentHashtag?: string;
  taskId?: string;
  status: 'streaming' | 'completed' | 'failed' | 'cancelled';
  stages?: ExecutionStage[];
  documentCard?: DocumentCardData;
  sources?: ResearchPaper[];
  usage?: TokenUsageSummary;
  errorMessage?: string;
  createdAt: number;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  chatId: string;
  taskId: string;
  agentId: string;
  title: string;
  format: 'markdown_pdf';
  storagePath: string;
  markdownContent: string;
  report: ResearchReport;
  status: 'ready' | 'archived';
  createdAt: number;
  updatedAt: number;
}

export interface TaskRecord {
  id: string;
  ownerId: string;
  chatId: string;
  agentId: string;
  trigger: 'manual' | 'scheduled' | 'event' | 'webhook';
  input: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  stages: ExecutionStage[];
  documentId?: string;
  error?: string;
  retryCount: number;
  idempotencyKey: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}
