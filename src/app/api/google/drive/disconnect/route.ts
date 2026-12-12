import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { apiSuccess, handleApiError } from '@/lib/api/http';
import { clearDriveConnection } from '@/lib/google/drive';

export const runtime = 'nodejs';

async function handleDisconnect(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const updated = await clearDriveConnection(user.uid, { revokeRemote: true });
    return apiSuccess({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  return handleDisconnect(request);
}

export async function DELETE(request: NextRequest) {
  return handleDisconnect(request);
}
