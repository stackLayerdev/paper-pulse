import { NextRequest } from 'next/server';
import { getServerEnv } from '@/lib/env';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { getAdminDb } from '@/lib/firebase/admin';
import { ensureBuiltinAgentsSeeded } from '@/lib/agents/seed';
import { executeDailyDigestRun } from '@/lib/agents/runtime';
import type { AgentProfile, UserDoc } from '@/types/domain';

export const runtime = 'nodejs';
export const maxDuration = 300;

async function handleCron(request: NextRequest) {
  try {
    const { CRON_SECRET } = getServerEnv();
    const auth = request.headers.get('authorization') || '';
    if (auth !== `Bearer ${CRON_SECRET}`) {
      return apiError('Invalid or missing cron secret.', 401, 'UNAUTHORIZED');
    }

    const db = getAdminDb();
    const usersSnap = await db.collection('users').get();
    const results: Array<{ uid: string; status: string; runId?: string; error?: string }> = [];

    for (const doc of usersSnap.docs) {
      const userDoc = doc.data() as Partial<UserDoc>;
      if (!userDoc.settings?.digest?.enabled || !userDoc.settings?.gemini?.connected) {
        continue;
      }

      try {
        await ensureBuiltinAgentsSeeded(doc.id);
        const agentSnap = await db.doc(`users/${doc.id}/agents/daily-research-digest`).get();
        if (!agentSnap.exists) continue;
        const agent = { id: agentSnap.id, ...(agentSnap.data() as Omit<AgentProfile, 'id'>) };

        const run = await executeDailyDigestRun({
          uid: doc.id,
          agent,
          settings: userDoc.settings,
          trigger: 'schedule',
        });
        results.push({ uid: doc.id, status: 'ok', runId: run.runId });
      } catch (err) {
        results.push({
          uid: doc.id,
          status: 'failed',
          error: err instanceof Error ? err.message : 'Run failed',
        });
      }
    }

    return apiSuccess({ dispatched: results.length, results });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
