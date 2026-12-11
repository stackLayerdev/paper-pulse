export type ReleaseVersion = '1.0' | '1.1' | '2.0';

export type FeatureKey =
  | 'chat_workspace'
  | 'hashtag_agents'
  | 'research_agent'
  | 'document_viewer'
  | 'document_library'
  | 'session_api_keys'
  | 'public_api_docs'
  | 'google_drive_sync'
  | 'public_agent_builder'
  | 'scheduled_automations';

export interface FeatureDefinition {
  key: FeatureKey;
  label: string;
  minVersion: ReleaseVersion;
  status: 'available' | 'beta' | 'planned' | 'coming_soon';
  description: string;
}

const VERSION_ORDER: Record<ReleaseVersion, number> = {
  '1.0': 100,
  '1.1': 110,
  '2.0': 200,
};

export const FEATURE_CATALOG: Record<FeatureKey, FeatureDefinition> = {
  chat_workspace: {
    key: 'chat_workspace',
    label: 'Chat-First Multi-Agent Workspace',
    minVersion: '1.0',
    status: 'available',
    description: 'Persistent multi-conversation chat dashboard with real-time execution progress.',
  },
  hashtag_agents: {
    key: 'hashtag_agents',
    label: 'Hashtag Agent Activation',
    minVersion: '1.0',
    status: 'available',
    description: 'Invoke registered agents directly in chat via #agent mentions.',
  },
  research_agent: {
    key: 'research_agent',
    label: 'Academic Research Agent',
    minVersion: '1.0',
    status: 'available',
    description: 'Searches OpenAlex, Semantic Scholar, Crossref, and arXiv to synthesize verified reports.',
  },
  document_viewer: {
    key: 'document_viewer',
    label: 'Integrated Document Viewer & PDF Export',
    minVersion: '1.0',
    status: 'available',
    description: 'Read structured reports, inspect citations, and download PDF files.',
  },
  document_library: {
    key: 'document_library',
    label: 'Private Document Library',
    minVersion: '1.0',
    status: 'available',
    description: 'User-isolated document history stored in Firestore and Firebase Storage.',
  },
  session_api_keys: {
    key: 'session_api_keys',
    label: 'Session-Only Provider API Keys',
    minVersion: '1.0',
    status: 'available',
    description: 'Ephemeral in-memory API keys that are never persisted to servers or logs.',
  },
  public_api_docs: {
    key: 'public_api_docs',
    label: 'Public REST & OpenAPI Reference',
    minVersion: '1.0',
    status: 'available',
    description: 'Interactive documentation for authenticated public platform endpoints.',
  },
  google_drive_sync: {
    key: 'google_drive_sync',
    label: 'Google Drive Export & Sync',
    minVersion: '1.1',
    status: 'coming_soon',
    description: 'Explicit-consent Google Drive integration for saving reports directly to Drive.',
  },
  public_agent_builder: {
    key: 'public_agent_builder',
    label: 'Conversational AI Agent Builder',
    minVersion: '2.0',
    status: 'coming_soon',
    description: 'Create, test, and publish custom AI agents through natural language conversation.',
  },
  scheduled_automations: {
    key: 'scheduled_automations',
    label: 'Scheduled & Triggered Automations',
    minVersion: '2.0',
    status: 'planned',
    description: 'Durable background agent workflows triggered on schedules or webhooks.',
  },
};

export function getActiveReleaseVersion(): ReleaseVersion {
  const v = process.env.FEATURE_VERSION;
  if (v === '1.1' || v === '2.0') return v;
  return '1.0';
}

export function isFeatureEnabled(
  feature: FeatureKey,
  options?: { isAdmin?: boolean; version?: ReleaseVersion }
): boolean {
  const version = options?.version ?? getActiveReleaseVersion();
  const def = FEATURE_CATALOG[feature];
  if (!def) return false;

  // Version 1.0: Agent Builder is strictly admin-only
  if (feature === 'public_agent_builder' && VERSION_ORDER[version] < VERSION_ORDER['2.0']) {
    return Boolean(options?.isAdmin);
  }

  return VERSION_ORDER[version] >= VERSION_ORDER[def.minVersion];
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const raw = process.env.ADMIN_EMAILS ?? '';
  const allowlist = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.trim().toLowerCase());
}
