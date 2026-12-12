import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import { saveTransientOAuthVerifier } from '@/lib/google/drive';
import {
  buildDriveAuthUrl,
  generatePkcePair,
  signDriveOAuthState,
} from '@/lib/google/oauth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const rate = checkRateLimit(`drive-connect:${user.uid}`, 15, 60_000);
    if (!rate.allowed) {
      return apiError('Too many Drive connection attempts. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    const returnParam = request.nextUrl.searchParams.get('returnTo');
    const returnTo = returnParam === 'onboarding' ? 'onboarding' : 'settings';

    const { codeVerifier, codeChallenge } = generatePkcePair();
    const { state, nonce } = signDriveOAuthState(user.uid, returnTo);

    await saveTransientOAuthVerifier(user.uid, nonce, codeVerifier);
    const authUrl = buildDriveAuthUrl({ state, codeChallenge });

    return apiSuccess({ authUrl });
  } catch (err) {
    return handleApiError(err);
  }
}
