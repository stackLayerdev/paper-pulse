import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/require-user';
import { apiSuccess, handleApiError } from '@/lib/api/http';
import { getAdminDb, NotFoundError } from '@/lib/firebase/admin';
import type { MessageRecord } from '@/types/domain';

export const runtime = 'nodejs';

const renameSchema = z.object({
  title: z.string().min(1).max(120),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ convId: string }> },
) {
  try {
    const user = await requireUser(request);
    const { convId } = await context.params;
    const convRef = getAdminDb().doc(`users/${user.uid}/conversations/${convId}`);
    const convSnap = await convRef.get();
    if (!convSnap.exists) {
      throw new NotFoundError('Conversation not found.');
    }
    const msgSnap = await convRef.collection('messages').orderBy('createdAt', 'asc').get();
    const messages = msgSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MessageRecord, 'id'>),
    }));
    return apiSuccess({
      conversation: { id: convSnap.id, ...convSnap.data() },
      messages,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ convId: string }> },
) {
  try {
    const user = await requireUser(request);
    const { convId } = await context.params;
    const body = renameSchema.parse(await request.json());
    const convRef = getAdminDb().doc(`users/${user.uid}/conversations/${convId}`);
    await convRef.set({ title: body.title, updatedAt: Date.now() }, { merge: true });
    return apiSuccess({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ convId: string }> },
) {
  try {
    const user = await requireUser(request);
    const { convId } = await context.params;
    const convRef = getAdminDb().doc(`users/${user.uid}/conversations/${convId}`);
    const msgs = await convRef.collection('messages').get();
    const batch = getAdminDb().batch();
    for (const m of msgs.docs) batch.delete(m.ref);
    batch.delete(convRef);
    await batch.commit();
    return apiSuccess({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
