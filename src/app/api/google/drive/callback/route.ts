import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth } from '@/lib/firebase/admin';
import { getOrCreateUserDoc, updateUserDocFields } from '@/lib/firebase/user-settings';
import {
  consumeTransientOAuthVerifier,
  ensurePaperPilotFolder,
  getDriveAccountEmail,
  getDriveRefreshToken,
  saveDriveRefreshToken,
} from '@/lib/google/drive';
import {
  exchangeCodeForTokens,
  verifyDriveOAuthState,
} from '@/lib/google/oauth';

export const runtime = 'nodejs';

function buildReturnUrl(
  request: NextRequest,
  returnTo: 'settings' | 'onboarding',
  params: Record<string, string>,
): URL {
  const host = request.headers.get('x-forwarded-host') || request.nextUrl.host;
  const proto = request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '');
  const base = host ? `${proto}://${host}` : request.nextUrl.origin;

  const path = returnTo === 'onboarding' ? '/app/onboarding' : '/app/settings';
  const url = new URL(path, base);
  if (returnTo === 'onboarding') {
    url.searchParams.set('step', '2');
  } else {
    url.searchParams.set('tab', 'drive');
  }
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return url;
}

export async function GET(request: NextRequest) {
  const oauthError = request.nextUrl.searchParams.get('error');
  const state = request.nextUrl.searchParams.get('state');
  const code = request.nextUrl.searchParams.get('code');

  let returnTo: 'settings' | 'onboarding' = 'settings';
  let uid: string | null = null;
  let nonce: string | null = null;

  if (state) {
    try {
      const verified = verifyDriveOAuthState(state);
      returnTo = verified.returnTo;
      uid = verified.uid;
      nonce = verified.nonce;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid OAuth state.';
      return NextResponse.redirect(
        buildReturnUrl(request, returnTo, { drive_error: msg }),
      );
    }
  }

  if (oauthError) {
    const message =
      oauthError === 'access_denied'
        ? 'Google Drive connection was cancelled.'
        : `Google OAuth error: ${oauthError}`;
    return NextResponse.redirect(
      buildReturnUrl(request, returnTo, { drive_error: message }),
    );
  }

  if (!uid || !nonce || !code) {
    return NextResponse.redirect(
      buildReturnUrl(request, returnTo, {
        drive_error: 'Missing OAuth code or state from Google callback.',
      }),
    );
  }

  try {
    const codeVerifier = await consumeTransientOAuthVerifier(uid, nonce);
    const tokens = await exchangeCodeForTokens({ code, codeVerifier });

    const existingRefreshToken = tokens.refresh_token ? null : await getDriveRefreshToken(uid);
    const refreshTokenToStore = tokens.refresh_token || existingRefreshToken;
    if (!refreshTokenToStore) {
      return NextResponse.redirect(
        buildReturnUrl(request, returnTo, {
          drive_error:
            'Google did not return an offline refresh token. Remove PaperPilot from Google Account permissions and try again.',
        }),
      );
    }

    const authUser = await getAdminAuth().getUser(uid);
    await getOrCreateUserDoc({
      uid: authUser.uid,
      email: authUser.email ?? undefined,
      displayName: authUser.displayName ?? undefined,
      photoURL: authUser.photoURL ?? undefined,
      decoded: { uid: authUser.uid } as Parameters<typeof getOrCreateUserDoc>[0]['decoded'],
    });

    await saveDriveRefreshToken(uid, refreshTokenToStore);

    const email = (await getDriveAccountEmail(tokens.access_token)) ?? authUser.email ?? null;
    const { folderId, folderName } = await ensurePaperPilotFolder(uid, tokens.access_token);

    await updateUserDocFields(uid, {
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

    return NextResponse.redirect(buildReturnUrl(request, returnTo, { drive: 'connected' }));
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to finalize Google Drive connection.';
    return NextResponse.redirect(
      buildReturnUrl(request, returnTo, { drive_error: message }),
    );
  }
}
