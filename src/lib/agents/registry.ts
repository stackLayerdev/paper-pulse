import { z } from 'zod';
import { Type, type FunctionDeclaration, type Schema } from '@google/genai';
import type { GoogleGenAI } from '@google/genai';
import type { RegisteredToolName } from './schema';
import type { UserSettings } from '@/types/domain';

export interface ToolEventInput {
  type: 'stage' | 'tool_call' | 'tool_result' | 'error' | 'info';
  stepId: string;
  name: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  input?: unknown;
  output?: unknown;
  durationMs?: number;
}

export interface ToolContext {
  uid: string;
  runId?: string;
  agentId: string;
  model: string;
  ai: GoogleGenAI | null;
  settings: UserSettings;
  emit: (event: ToolEventInput) => Promise<void>;
}

export interface AgentTool<TInput = unknown, TOutput = unknown> {
  name: RegisteredToolName;
  description: string;
  inputSchema: z.ZodType<TInput>;
  geminiParameters: Schema;
  execute: (input: TInput, ctx: ToolContext) => Promise<TOutput>;
}

const TOOL_REGISTRY = new Map<RegisteredToolName, AgentTool<unknown, unknown>>();

export function registerTool<TInput, TOutput>(tool: AgentTool<TInput, TOutput>): void {
  TOOL_REGISTRY.set(tool.name, tool as AgentTool<unknown, unknown>);
}

export function getTool(name: RegisteredToolName): AgentTool<unknown, unknown> | undefined {
  return TOOL_REGISTRY.get(name);
}

export function listRegisteredTools(): AgentTool<unknown, unknown>[] {
  return [...TOOL_REGISTRY.values()];
}

export function toGeminiFunctionDeclarations(
  names: RegisteredToolName[],
): FunctionDeclaration[] {
  const declarations: FunctionDeclaration[] = [];
  for (const name of names) {
    const tool = TOOL_REGISTRY.get(name);
    if (!tool) continue;
    declarations.push({
      name: tool.name,
      description: tool.description,
      parameters: tool.geminiParameters ?? { type: Type.OBJECT, properties: {} },
    });
  }
  return declarations;
}
