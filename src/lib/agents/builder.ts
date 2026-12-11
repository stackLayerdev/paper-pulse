import { z } from 'zod';
import { slugifyHashtag } from '@/lib/utils';
import { getRegisteredSkill, listRegisteredSkills } from '@/lib/agents/skills';
import type { AgentDefinition, AgentType } from '@/types/domain';

export const agentDefinitionSchema = z.object({
  id: z.string().min(2).max(48),
  hashtag: z
    .string()
    .min(2)
    .max(24)
    .regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(64),
  description: z.string().min(5).max(400),
  icon: z.string().min(1).max(32),
  ownerId: z.string().min(1),
  type: z.enum(['research', 'assistant', 'document', 'automation', 'custom']),
  systemInstructions: z.string().min(10).max(4000),
  model: z.object({
    provider: z.enum(['openai', 'anthropic', 'gemini', 'builtin']),
    modelId: z.string().min(1),
    temperature: z.number().min(0).max(2).optional(),
    maxTokens: z.number().int().min(100).max(16000).optional(),
  }),
  skills: z.array(z.string()).min(1),
  availableTools: z.array(z.string()),
  allowedIntegrations: z.array(z.string()),
  memory: z.object({
    mode: z.enum(['session', 'conversation', 'persistent']),
    maxContextMessages: z.number().int().min(1).max(100),
  }),
  triggers: z.object({
    manual: z.boolean(),
    hashtag: z.boolean(),
    scheduled: z.boolean(),
    webhook: z.boolean(),
    cronExpression: z.string().optional(),
  }),
  output: z.object({
    markdown: z.boolean(),
    structuredReport: z.boolean(),
    pdfExport: z.boolean(),
    citations: z.boolean(),
  }),
  authorization: z.object({
    requireAuth: z.boolean(),
    allowedRoles: z.array(z.enum(['user', 'admin'])),
    allowUserApiKeys: z.boolean(),
    allowExternalNetwork: z.boolean(),
  }),
  version: z.number().int().min(1),
  status: z.enum([
    'draft',
    'configuring',
    'testing',
    'ready',
    'published',
    'paused',
    'disabled',
  ]),
  visibility: z.enum(['system', 'private', 'shared']),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export interface BuilderDesignResult {
  agent: AgentDefinition;
  stages: Array<{ label: string; status: 'completed' }>;
  discoveredSkills: string[];
  validationErrors: string[];
}

export function validateAgentDefinition(
  candidate: unknown
): { valid: boolean; errors: string[]; agent?: AgentDefinition } {
  const parsed = agentDefinitionSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const errors: string[] = [];
  for (const skillId of parsed.data.skills) {
    const skill = getRegisteredSkill(skillId);
    if (!skill) {
      errors.push(`Unknown skill ID: ${skillId}`);
    } else if (!skill.allowedAgentTypes.includes(parsed.data.type)) {
      errors.push(
        `Skill "${skillId}" is not allowed for agent type "${parsed.data.type}".`
      );
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, errors: [], agent: parsed.data as AgentDefinition };
}

/**
 * Conversational Agent Builder specification generator.
 * Powers both system agent bootstrapping (v1.0) and user-facing Builder (v2.0).
 */
export function buildAgentFromSpecification(params: {
  prompt: string;
  ownerId: string;
  visibility?: 'system' | 'private' | 'shared';
  overrideId?: string;
  overrideHashtag?: string;
  overrideName?: string;
  overrideType?: AgentType;
}): BuilderDesignResult {
  const lower = params.prompt.toLowerCase();
  const isResearch =
    params.overrideType === 'research' ||
    lower.includes('paper') ||
    lower.includes('research') ||
    lower.includes('academic') ||
    lower.includes('citation');

  const isDocument =
    params.overrideType === 'document' ||
    lower.includes('pdf') ||
    lower.includes('report') ||
    lower.includes('document');

  const type: AgentType = params.overrideType ?? (isResearch ? 'research' : 'assistant');
  const allSkills = listRegisteredSkills();

  const selectedSkills: string[] = [];
  if (isResearch) {
    selectedSkills.push('academic_paper_search', 'research_report_synthesis');
  } else {
    selectedSkills.push('general_assistant_response');
  }

  const validSkills = selectedSkills.filter((id) =>
    allSkills.some((s) => s.id === id)
  );

  const now = Date.now();
  const name =
    params.overrideName ||
    (isResearch ? 'Research Agent' : 'General Assistant');
  const hashtag = params.overrideHashtag || slugifyHashtag(name) || 'agent';
  const id = params.overrideId || `${hashtag}-${now.toString(36)}`;

  const draft: AgentDefinition = {
    id,
    hashtag,
    name,
    description: isResearch
      ? 'Discovers, ranks, and synthesizes verified academic papers from OpenAlex, Semantic Scholar, Crossref, and arXiv into structured reports.'
      : 'General-purpose conversational assistant running on your configured model provider.',
    icon: isResearch ? 'BookOpen' : 'Bot',
    ownerId: params.ownerId,
    type,
    systemInstructions: params.prompt.trim(),
    model: {
      provider: 'builtin',
      modelId: 'paperpulse-research-synthesizer',
      temperature: 0.2,
      maxTokens: 2200,
    },
    skills: validSkills,
    availableTools: validSkills,
    allowedIntegrations: isResearch
      ? ['openalex', 'semantic_scholar', 'crossref', 'arxiv']
      : [],
    memory: {
      mode: 'conversation',
      maxContextMessages: 20,
    },
    triggers: {
      manual: true,
      hashtag: true,
      scheduled: false,
      webhook: false,
    },
    output: {
      markdown: true,
      structuredReport: isResearch || isDocument,
      pdfExport: isResearch || isDocument,
      citations: isResearch,
    },
    authorization: {
      requireAuth: true,
      allowedRoles: ['user', 'admin'],
      allowUserApiKeys: true,
      allowExternalNetwork: isResearch,
    },
    version: 1,
    status: 'ready',
    visibility: params.visibility ?? 'private',
    createdAt: now,
    updatedAt: now,
  };

  const validation = validateAgentDefinition(draft);

  return {
    agent: draft,
    stages: [
      { label: 'Understanding requirements', status: 'completed' },
      { label: 'Discovering skills', status: 'completed' },
      { label: 'Designing workflow', status: 'completed' },
      { label: 'Configuring agent', status: 'completed' },
      { label: 'Validating permissions', status: 'completed' },
      { label: 'Ready for review', status: 'completed' },
    ],
    discoveredSkills: validSkills,
    validationErrors: validation.errors,
  };
}
