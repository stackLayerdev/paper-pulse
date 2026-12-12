import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { apiSuccess, handleApiError } from '@/lib/api/http';
import { ensureBuiltinAgentsSeeded } from '@/lib/agents/seed';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const agents = await ensureBuiltinAgentsSeeded(user.uid);
    return apiSuccess({ agents });
  } catch (err) {
    return handleApiError(err);
  }
}
