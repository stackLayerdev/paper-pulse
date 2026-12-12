import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/require-user';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import { getAdminDb, NotFoundError } from '@/lib/firebase/admin';
import { getOrCreateUserDoc } from '@/lib/firebase/user-settings';
import { ensureBuiltinAgentsSeeded } from '@/lib/agents/seed';
import { executeDailyDigestRun } from '@/lib/agents/runtime';
import type { AgentProfile, RunRecord } from '@/types/domain';

export const runtime = 'nodejs';
export const maxDuration = 300;

const startRunSchema = z.object({
  agentId: z.string().min(1).default('daily-research-digest'),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const snap = await getAdminDb()
      .collection(`users/${user.uid}/runs`)
      .orderBy('startedAt', 'desc')
      .limit(30)
      .get();

    const runs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RunRecord, 'id'>) }));
    return apiSuccess({ runs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const rate = checkRateLimit(`run-start:${user.uid}`, 10, 60_000);
    if (!rate.allowed) {
      return apiError('Too many run requests. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    const body = startRunSchema.parse(await request.json().catch(() => ({})));
    const userDoc = await getOrCreateUserDoc(user);
    if (!userDoc.settings.gemini.connected) {
      return apiError('Connect your Gemini API key in Settings before running an agent.', 400, 'GEMINI_NOT_CONNECTED');
    }

    await ensureBuiltinAgentsSeeded(user.uid);
    const agentSnap = await getAdminDb().doc(`users/${user.uid}/agents/${body.agentId}`).get();
    if (!agentSnap.exists) {
      throw new NotFoundError(`Agent "${body.agentId}" not found.`);
    }
    const agent = { id: agentSnap.id, ...(agentSnap.data() as Omit<AgentProfile, 'id'>) };

    const result = await executeDailyDigestRun({
      uid: user.uid,
      agent,
      settings: userDoc.settings,
      trigger: 'manual',
    });

    return apiSuccess(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
