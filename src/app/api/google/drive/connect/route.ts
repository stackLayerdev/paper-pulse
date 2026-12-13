import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import {
  ensurePaperPilotFolder,
  getDriveAccountEmail,
  saveDriveAccessToken,
} from '@/lib/google/drive';
import { updateUserDocFields } from '@/lib/firebase/user-settings';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const rate = checkRateLimit(`drive-connect:${user.uid}`, 15, 60_000);
    if (!rate.allowed) {
      return apiError('Too many Drive connection attempts. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    let accessToken: string | undefined;
    try {
      const body = (await request.json()) as { accessToken?: unknown };
      accessToken =
        typeof body.accessToken === 'string' ? body.accessToken : undefined;
    } catch {
      accessToken = undefined;
    }
    if (!accessToken) {
      return apiError('Google Drive access token is required.', 400, 'INVALID_TOKEN');
    }

    // Validate the Firebase-supplied Google access token by asking Drive who it belongs to.
    const email = await getDriveAccountEmail(accessToken);
    if (!email) {
      return apiError(
        'Unable to verify the Google Drive access token. Please sign in to Google again.',
        401,
        'INVALID_TOKEN',
      );
    }

    await saveDriveAccessToken(user.uid, accessToken);
    const { folderId, folderName } = await ensurePaperPilotFolder(user.uid, accessToken);

    await updateUserDocFields(user.uid, {
      settings: {
        drive: {
          connected: true,
          email,
          folderId,
          folderName,
          connectedAt: Date.now(),
        },
      },
    });

    return apiSuccess({ connected: true, email, folderId, folderName });
  } catch (err) {
    return handleApiError(err);
  }
}
