import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/require-user';
import { apiSuccess, handleApiError } from '@/lib/api/http';
import { getAdminDb } from '@/lib/firebase/admin';
import type { ConversationRecord } from '@/types/domain';

export const runtime = 'nodejs';

const createConvSchema = z.object({
  agentId: z.string().min(1).default('research-assistant'),
  title: z.string().min(1).max(120).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const snap = await getAdminDb()
      .collection(`users/${user.uid}/conversations`)
      .orderBy('updatedAt', 'desc')
      .limit(50)
      .get();

    const conversations = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ConversationRecord, 'id'>),
    }));
    return apiSuccess({ conversations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = createConvSchema.parse(await request.json().catch(() => ({})));
    const now = Date.now();
    const ref = getAdminDb().collection(`users/${user.uid}/conversations`).doc();
    const record: Omit<ConversationRecord, 'id'> = {
      agentId: body.agentId,
      title: body.title || 'New conversation',
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(record);
    return apiSuccess({ conversation: { id: ref.id, ...record } }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
