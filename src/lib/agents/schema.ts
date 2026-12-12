import { z } from 'zod';

export const REGISTERED_TOOL_NAMES = [
  'fetch_new_papers',
  'extract_keywords',
  'rank_papers',
  'read_paper',
  'summarize_paper',
  'compose_report',
  'save_artifact',
  'export_to_drive',
  'web_fetch',
] as const;

export type RegisteredToolName = (typeof REGISTERED_TOOL_NAMES)[number];

export const agentProfileSchema = z.object({
  id: z.string().min(1).max(64).regex(/^[a-z0-9-]+$/),
  schemaVersion: z.literal(1),
  name: z.string().min(1).max(80),
  description: z.string().min(1).max(400),
  avatar: z.string().max(120).optional(),
  systemPrompt: z.string().min(1).max(8000),
  instructions: z.string().min(1).max(8000),
  model: z.object({
    useUserDefault: z.boolean(),
    override: z.string().min(1).optional(),
    temperature: z.number().min(0).max(2),
    maxOutputTokens: z.number().int().min(256).max(65536),
  }),
  tools: z.array(z.enum(REGISTERED_TOOL_NAMES)),
  limits: z.object({
    maxSteps: z.number().int().min(1).max(50),
    maxToolCalls: z.number().int().min(1).max(100),
    timeoutMs: z.number().int().min(5000).max(300000),
  }),
  trigger: z.object({
    type: z.enum(['manual', 'schedule', 'chat']),
    schedule: z
      .object({
        time: z.string().regex(/^\d{2}:\d{2}$/),
        timezone: z.string().min(1),
      })
      .optional(),
  }),
  output: z.object({
    type: z.enum(['report', 'chat']),
    template: z.string().max(4000).optional(),
  }),
  builtin: z.boolean(),
  createdBy: z.enum(['system', 'user', 'builder']),
  createdAt: z.number(),
  updatedAt: z.number(),
  version: z.number().int().min(1),
});

export type ValidatedAgentProfile = z.infer<typeof agentProfileSchema>;

export function validateAgentProfile(input: unknown): ValidatedAgentProfile {
  return agentProfileSchema.parse(input);
}
