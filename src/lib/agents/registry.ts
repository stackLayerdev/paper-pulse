import { buildAgentFromSpecification } from '@/lib/agents/builder';
import type { AgentDefinition } from '@/types/domain';

/**
 * System agents are NOT hardcoded as separate runtime branches.
 * They are instantiated through the exact same Agent Builder specification pipeline
 * and executed by the unified AgentRuntime.
 */
function createSystemAgents(): AgentDefinition[] {
  const researchBuilt = buildAgentFromSpecification({
    overrideId: 'research-agent-v1',
    overrideHashtag: 'research',
    overrideName: 'Research Agent',
    overrideType: 'research',
    ownerId: 'system',
    visibility: 'system',
    prompt:
      'Find the most relevant and important academic papers on the requested topic, rank them by relevance, significance, and recency balance, verify metadata and original links, and generate a structured research report with citations.',
  });

  const assistantBuilt = buildAgentFromSpecification({
    overrideId: 'general-assistant-v1',
    overrideHashtag: 'assistant',
    overrideName: 'General Assistant',
    overrideType: 'assistant',
    ownerId: 'system',
    visibility: 'system',
    prompt:
      'Assist the user with clear, concise, and accurate answers using the configured AI model provider.',
  });

  return [
    { ...researchBuilt.agent, status: 'published' },
    { ...assistantBuilt.agent, status: 'published' },
  ];
}

const SYSTEM_AGENTS: AgentDefinition[] = createSystemAgents();

export function listSystemAgents(): AgentDefinition[] {
  return SYSTEM_AGENTS.filter((a) => a.status === 'published');
}

export function resolveAgent(
  idOrHashtag: string,
  userAgents: AgentDefinition[] = []
): AgentDefinition | undefined {
  const clean = idOrHashtag.replace(/^#/, '').trim().toLowerCase();
  const all = [...userAgents, ...SYSTEM_AGENTS];
  return all.find(
    (a) =>
      (a.id.toLowerCase() === clean || a.hashtag.toLowerCase() === clean) &&
      (a.status === 'published' || a.status === 'ready')
  );
}

export function extractHashtagFromMessage(message: string): string | null {
  const match = message.match(/(?:^|\s)#([a-z0-9_-]+)/i);
  return match?.[1]?.toLowerCase() ?? null;
}
