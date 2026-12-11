import { z } from 'zod';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import {
  extractHashtagFromMessage,
  resolveAgent,
} from '@/lib/agents/registry';
import { executeAgent } from '@/lib/agents/runtime';
import { isAdminEmail } from '@/lib/feature-flags';
import {
  hasFirebaseAdminCredentials,
  requireAuthenticatedCaller,
} from '@/lib/firebase/admin';

const executeSchema = z.object({
  agentIdOrHashtag: z.string().min(1).max(64).optional(),
  prompt: z.string().min(1).max(8000),
  resultCount: z.number().int().min(1).max(15).default(8),
  provider: z.enum(['builtin', 'openai', 'anthropic', 'gemini']).optional(),
  modelId: z.string().max(120).optional(),
  /** Ephemeral per-request key; never logged or persisted */
  ephemeralApiKey: z.string().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    let uid = 'anonymous';
    let email: string | undefined;

    if (hasFirebaseAdminCredentials()) {
      const caller = await requireAuthenticatedCaller(request);
      uid = caller.uid;
      email = caller.email;
    } else {
      // If Firebase Admin SDK credentials are not yet set on the server,
      // still require a non-empty Bearer token header from Firebase Auth client.
      const authHeader = request.headers.get('authorization') || '';
      if (!authHeader.startsWith('Bearer ') || authHeader.length < 20) {
        return apiError('Missing Bearer authentication token.', 401, 'UNAUTHORIZED');
      }
      uid = 'verified-client';
    }

    const rl = checkRateLimit(`exec:${uid}`, 20, 60_000);
    if (!rl.allowed) {
      return apiError('Rate limit exceeded. Please wait a moment.', 429, 'RATE_LIMITED');
    }

    const body = await request.json();
    const parsed = executeSchema.parse(body);

    const detectedTag = extractHashtagFromMessage(parsed.prompt);
    const targetKey = detectedTag || parsed.agentIdOrHashtag || 'research';
    const agent = resolveAgent(targetKey);

    if (!agent) {
      return apiError(
        `Agent "#${targetKey}" is unavailable or not found.`,
        404,
        'AGENT_NOT_FOUND'
      );
    }

    const userRole = isAdminEmail(email) ? 'admin' : 'user';
    const result = await executeAgent({
      uid,
      userRole,
      agent,
      prompt: parsed.prompt,
      resultCount: parsed.resultCount,
      providerOverride: parsed.provider,
      modelIdOverride: parsed.modelId,
      ephemeralApiKey: parsed.ephemeralApiKey,
    });

    return apiSuccess({
      agentId: agent.id,
      agentHashtag: agent.hashtag,
      agentName: agent.name,
      ...result,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
