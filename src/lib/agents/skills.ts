import { z } from 'zod';
import {
  discoverPapers,
  renderReportMarkdown,
  synthesizeResearchReport,
} from '@/lib/research/engine';
import { generateCompletion } from '@/lib/models/adapters';
import type {
  AgentType,
  ProviderId,
  ResearchPaper,
  ResearchReport,
} from '@/types/domain';

export interface SkillExecutionContext {
  uid: string;
  agentId: string;
  provider: ProviderId;
  modelId: string;
  ephemeralApiKey?: string;
}

export interface SkillDefinition<TInput = unknown, TOutput = unknown> {
  id: string;
  name: string;
  description: string;
  version: string;
  timeoutMs: number;
  requiredPermissions: string[];
  allowedAgentTypes: AgentType[];
  inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  outputSchema: z.ZodType<TOutput, z.ZodTypeDef, unknown>;
  execute: (input: TInput, ctx: SkillExecutionContext) => Promise<TOutput>;
}

const searchInputSchema = z.object({
  query: z.string().min(1),
  resultCount: z.number().int().min(1).max(20).default(8),
});

const searchOutputSchema = z.object({
  keywords: z.array(z.string()),
  totalCandidates: z.number(),
  selectedPapers: z.array(z.any()),
});

const synthesizeInputSchema = z.object({
  query: z.string().min(1),
  keywords: z.array(z.string()),
  papers: z.array(z.any()),
});

const synthesizeOutputSchema = z.object({
  report: z.any(),
  markdown: z.string(),
});

const chatInputSchema = z.object({
  prompt: z.string().min(1),
  systemInstructions: z.string().default('You are a helpful AI assistant.'),
});

const chatOutputSchema = z.object({
  reply: z.string(),
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SKILL_REGISTRY: Record<string, SkillDefinition<any, any>> = {
  academic_paper_search: {
    id: 'academic_paper_search',
    name: 'Academic Paper Search & Ranking',
    description:
      'Queries OpenAlex, Semantic Scholar, Crossref, and arXiv, deduplicates results, and ranks key papers.',
    version: '1.0.0',
    timeoutMs: 25000,
    requiredPermissions: ['network:academic_apis'],
    allowedAgentTypes: ['research', 'custom'],
    inputSchema: searchInputSchema,
    outputSchema: searchOutputSchema,
    execute: async (input) => {
      const parsed = searchInputSchema.parse(input);
      return discoverPapers(parsed.query, parsed.resultCount);
    },
  } as SkillDefinition<z.infer<typeof searchInputSchema>, z.infer<typeof searchOutputSchema>>,

  research_report_synthesis: {
    id: 'research_report_synthesis',
    name: 'Research Report Synthesis',
    description:
      'Synthesizes verified papers into a structured report with citations, gaps, and Markdown output.',
    version: '1.0.0',
    timeoutMs: 30000,
    requiredPermissions: ['documents:create'],
    allowedAgentTypes: ['research', 'document', 'custom'],
    inputSchema: synthesizeInputSchema,
    outputSchema: synthesizeOutputSchema,
    execute: async (input, ctx) => {
      const parsed = synthesizeInputSchema.parse(input);
      const report: ResearchReport = await synthesizeResearchReport({
        query: parsed.query,
        keywords: parsed.keywords,
        papers: parsed.papers as ResearchPaper[],
        provider: ctx.provider,
        modelId: ctx.modelId,
        ephemeralApiKey: ctx.ephemeralApiKey,
      });
      const markdown = renderReportMarkdown(report);
      return { report, markdown };
    },
  } as SkillDefinition<
    z.infer<typeof synthesizeInputSchema>,
    z.infer<typeof synthesizeOutputSchema>
  >,

  general_assistant_response: {
    id: 'general_assistant_response',
    name: 'Conversational Assistant Response',
    description: 'Generates grounded conversational responses using the configured model adapter.',
    version: '1.0.0',
    timeoutMs: 25000,
    requiredPermissions: [],
    allowedAgentTypes: ['assistant', 'research', 'document', 'custom'],
    inputSchema: chatInputSchema,
    outputSchema: chatOutputSchema,
    execute: async (input, ctx) => {
      const parsed = chatInputSchema.parse(input);
      if (ctx.provider === 'builtin') {
        return {
          reply: `I received your message: "${parsed.prompt}". To run live AI chat completions with Google Gemini, add your session-only Gemini API key in Settings → AI Provider, or mention #research to run a live academic literature search right now.`,
        };
      }
      if (!ctx.ephemeralApiKey?.trim()) {
        return {
          reply:
            'Your Google Gemini session key is not active in this browser tab (session keys are cleared on page reload for privacy). Please open **Settings → AI Provider → Google Gemini API Key**, enter your key, and click **Activate & Fetch Models** — or use `#research <topic>` right now.',
        };
      }
      const res = await generateCompletion({
        provider: ctx.provider,
        modelId: ctx.modelId,
        systemPrompt: parsed.systemInstructions,
        userPrompt: parsed.prompt,
        ephemeralApiKey: ctx.ephemeralApiKey,
      });
      return {
        reply:
          res.content ||
          'Gemini returned an empty response for this prompt. Please try again or switch models in Settings.',
        usage: res.usage
          ? {
              provider: res.provider,
              modelId: res.modelId,
              ...res.usage,
            }
          : undefined,
      };
    },
  } as SkillDefinition<z.infer<typeof chatInputSchema>, z.infer<typeof chatOutputSchema>>,
};

export function listRegisteredSkills() {
  return Object.values(SKILL_REGISTRY).map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    version: s.version,
    requiredPermissions: s.requiredPermissions,
    allowedAgentTypes: s.allowedAgentTypes,
  }));
}

export function getRegisteredSkill(skillId: string): SkillDefinition | undefined {
  return SKILL_REGISTRY[skillId];
}
