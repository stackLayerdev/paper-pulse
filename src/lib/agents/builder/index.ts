import { REGISTERED_TOOL_NAMES, validateAgentProfile, type ValidatedAgentProfile } from '../schema';

export const BOT_BUILDER_SYSTEM_PROMPT = `
You are the PaperPilot Bot Builder meta-agent (V2).
Your job is to interview the user (at most 5 concise clarifying questions if needed) and then output a valid AgentProfile JSON object.
You may only assign tools from the registered tool list: ${REGISTERED_TOOL_NAMES.join(', ')}.
`.trim();

export function buildAgentProfileDraft(input: {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  instructions: string;
  tools: string[];
  outputType?: 'report' | 'chat';
}): ValidatedAgentProfile {
  const now = Date.now();
  return validateAgentProfile({
    id: input.id,
    schemaVersion: 1,
    name: input.name,
    description: input.description,
    systemPrompt: input.systemPrompt,
    instructions: input.instructions,
    model: {
      useUserDefault: true,
      temperature: 0.2,
      maxOutputTokens: 8192,
    },
    tools: input.tools,
    limits: {
      maxSteps: 12,
      maxToolCalls: 25,
      timeoutMs: 180000,
    },
    trigger: {
      type: input.outputType === 'report' ? 'schedule' : 'chat',
    },
    output: {
      type: input.outputType ?? 'chat',
    },
    builtin: false,
    createdBy: 'builder',
    createdAt: now,
    updatedAt: now,
    version: 1,
  });
}
