import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/require-user';
import { apiSuccess, handleApiError } from '@/lib/api/http';
import { getAdminDb, NotFoundError } from '@/lib/firebase/admin';
import { ensureBuiltinAgentsSeeded } from '@/lib/agents/seed';
import { REGISTERED_TOOL_NAMES } from '@/lib/agents/schema';
import type { AgentProfile } from '@/types/domain';

export const runtime = 'nodejs';

const patchAgentSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().min(1).max(400).optional(),
  systemPrompt: z.string().min(1).max(8000).optional(),
  instructions: z.string().min(1).max(8000).optional(),
  tools: z.array(z.enum(REGISTERED_TOOL_NAMES)).optional(),
  model: z
    .object({
      useUserDefault: z.boolean().optional(),
      override: z.string().optional(),
      temperature: z.number().min(0).max(2).optional(),
      maxOutputTokens: z.number().int().min(256).max(65536).optional(),
    })
    .optional(),
  trigger: z
    .object({
      type: z.enum(['manual', 'schedule', 'chat']).optional(),
      schedule: z
        .object({
          time: z.string().regex(/^\d{2}:\d{2}$/),
          timezone: z.string().min(1),
        })
        .optional(),
    })
    .optional(),
  output: z
    .object({
      type: z.enum(['report', 'chat']).optional(),
      template: z.string().max(4000).optional(),
    })
    .optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request);
    const { id } = await context.params;
    await ensureBuiltinAgentsSeeded(user.uid);
    const snap = await getAdminDb().doc(`users/${user.uid}/agents/${id}`).get();
    if (!snap.exists) {
      throw new NotFoundError(`Agent "${id}" not found.`);
    }
    return apiSuccess({ agent: { id: snap.id, ...snap.data() } as AgentProfile });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request);
    const { id } = await context.params;
    const body = patchAgentSchema.parse(await request.json());

    const ref = getAdminDb().doc(`users/${user.uid}/agents/${id}`);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new NotFoundError(`Agent "${id}" not found.`);
    }
    const current = snap.data() as AgentProfile;
    const updated: AgentProfile = {
      ...current,
      ...body,
      model: body.model ? { ...current.model, ...body.model } : current.model,
      trigger: body.trigger
        ? {
            type: body.trigger.type ?? current.trigger.type,
            schedule: body.trigger.schedule ?? current.trigger.schedule,
          }
        : current.trigger,
      output: body.output
        ? {
            type: body.output.type ?? current.output.type,
            template: body.output.template ?? current.output.template,
          }
        : current.output,
      updatedAt: Date.now(),
      version: (current.version ?? 1) + 1,
    };

    await ref.set(updated, { merge: true });
    return apiSuccess({ agent: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
