// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest } from 'next/server';
import { getAdminAuth, getAdminDb, isEmulatorActive } from '@/lib/firebase/admin';
import { GET as connectGet } from '@/app/api/google/drive/connect/route';
import { GET as callbackGet } from '@/app/api/google/drive/callback/route';
import { POST as disconnectPost } from '@/app/api/google/drive/disconnect/route';
import {
  DriveDisconnectedError,
  DriveDuplicateFileError,
  uploadArtifactToDrive,
} from '@/lib/google/drive';

const hasEmulators = isEmulatorActive();

const server = setupServer();

async function createEmulatorUserAndToken(uid: string, email: string): Promise<string> {
  const auth = getAdminAuth();
  try {
    await auth.deleteUser(uid);
  } catch {
    // ignore if absent
  }
  await auth.createUser({ uid, email, displayName: 'Drive Test User' });
  const customToken = await auth.createCustomToken(uid);
  const res = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    },
  );
  const data = (await res.json()) as { idToken: string };
  return data.idToken;
}

describe.skipIf(!hasEmulators)('Google Drive OAuth & upload integration (emulators + MSW)', () => {
  const uid = 'drive-integration-user';
  let idToken = '';

  beforeAll(async () => {
    await getAdminDb().doc('_health/boot').set({ ok: true });
    server.listen();
    idToken = await createEmulatorUserAndToken(uid, 'drive-test@example.com');

    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'demo-api-key';
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = 'localhost';
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'paperpilot-emulator';
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '1:123456:web:abcdef';
    process.env.FIREBASE_ADMIN_PROJECT_ID = 'paperpilot-emulator';
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'emulator@paperpilot-emulator.iam.gserviceaccount.com';
    process.env.FIREBASE_ADMIN_PRIVATE_KEY = '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCtest\n-----END PRIVATE KEY-----\n';
    process.env.SECRETS_ENCRYPTION_KEY = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env.INTERNAL_SIGNING_SECRET = 'test-internal-secret-0123456789abcdef';
    process.env.CRON_SECRET = 'test-cron-secret-0123456789abcdef';
    process.env.GOOGLE_OAUTH_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = 'test-client-secret';
    process.env.GOOGLE_OAUTH_REDIRECT_URI = 'http://localhost:3000/api/google/drive/callback';
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
  });

  it('connects Drive via OAuth + PKCE, uploads MD/PDF/GDoc, handles duplicates & invalid_grant, and disconnects', async () => {
    const uploadMethods: string[] = [];
    let folderCreated = false;
    let revoked = false;
    let nextUploadId = 1;

    server.use(
      http.post('https://oauth2.googleapis.com/token', async ({ request }) => {
        const text = await request.text();
        const params = new URLSearchParams(text);
        if (params.get('grant_type') === 'authorization_code') {
          return HttpResponse.json({
            access_token: 'access-token-1',
            expires_in: 3600,
            refresh_token: 'refresh-token-secret-1',
            scope: 'https://www.googleapis.com/auth/drive.file',
            token_type: 'Bearer',
          });
        }
        return HttpResponse.json({
          access_token: 'access-token-2',
          expires_in: 3600,
          token_type: 'Bearer',
        });
      }),
      http.get('https://www.googleapis.com/drive/v3/about', () => {
        return HttpResponse.json({ user: { emailAddress: 'drive-owner@example.com' } });
      }),
      http.get('https://www.googleapis.com/drive/v3/files', () => {
        return HttpResponse.json({ files: [] });
      }),
      http.post('https://www.googleapis.com/drive/v3/files', () => {
        folderCreated = true;
        return HttpResponse.json({ id: 'folder-123', name: 'PaperPilot Reports' });
      }),
      http.get('https://www.googleapis.com/drive/v3/files/folder-123', () => {
        return HttpResponse.json({ id: 'folder-123', name: 'PaperPilot Reports', trashed: false });
      }),
      http.post('https://www.googleapis.com/upload/drive/v3/files', () => {
        uploadMethods.push('POST');
        const id = `drive-file-${nextUploadId++}`;
        return HttpResponse.json({
          id,
          webViewLink: `https://drive.google.com/file/d/${id}/view`,
        });
      }),
      http.patch('https://www.googleapis.com/upload/drive/v3/files/:fileId', ({ params }) => {
        uploadMethods.push('PATCH');
        return HttpResponse.json({
          id: params.fileId,
          webViewLink: `https://drive.google.com/file/d/${params.fileId}/view`,
        });
      }),
      http.post('https://oauth2.googleapis.com/revoke', () => {
        revoked = true;
        return HttpResponse.json({ ok: true });
      }),
    );

    // 1. Connect
    const connectReq = new NextRequest('http://localhost:3000/api/google/drive/connect', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const connectRes = await connectGet(connectReq);
    expect(connectRes.status, await connectRes.clone().text()).toBe(200);
    const connectJson = (await connectRes.json()) as { ok: true; data: { authUrl: string } };
    const authUrl = new URL(connectJson.data.authUrl);
    expect(authUrl.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.file');
    expect(authUrl.searchParams.get('access_type')).toBe('offline');
    expect(authUrl.searchParams.get('code_challenge_method')).toBe('S256');
    const state = authUrl.searchParams.get('state')!;

    // 2. Callback
    const callbackReq = new NextRequest(
      `http://localhost:3000/api/google/drive/callback?code=auth-code-123&state=${encodeURIComponent(state)}`,
    );
    const callbackRes = await callbackGet(callbackReq);
    expect(callbackRes.status).toBe(307);
    expect(callbackRes.headers.get('location')).toContain('/app/settings?tab=drive&drive=connected');
    expect(folderCreated).toBe(true);

    const secretSnap = await getAdminDb().doc(`users/${uid}/secrets/googleDrive`).get();
    expect(secretSnap.exists).toBe(true);
    expect(JSON.stringify(secretSnap.data())).not.toContain('refresh-token-secret-1');

    // 3. Seed artifact & upload (gdoc -> duplicate -> replace -> copy)
    const artifactId = 'art-1';
    await getAdminDb().doc(`users/${uid}/artifacts/${artifactId}`).set({
      runId: 'run-1',
      agentId: 'daily-research-digest',
      title: 'Daily Research Digest 2026-12-13',
      type: 'report',
      markdown: '# Daily Research Digest\n\nSummary text.',
      html: '<h1>Daily Research Digest</h1><p>Summary text.</p>',
      createdAt: Date.now(),
    });

    const firstUpload = await uploadArtifactToDrive(uid, artifactId, { format: 'gdoc' });
    expect(firstUpload.fileId).toBe('drive-file-1');
    expect(uploadMethods).toEqual(['POST']);

    await expect(uploadArtifactToDrive(uid, artifactId, { format: 'gdoc' })).rejects.toBeInstanceOf(
      DriveDuplicateFileError,
    );

    const replaced = await uploadArtifactToDrive(uid, artifactId, {
      format: 'pdf',
      mode: 'replace',
    });
    expect(replaced.fileId).toBe('drive-file-1');
    expect(uploadMethods).toEqual(['POST', 'PATCH']);

    const copied = await uploadArtifactToDrive(uid, artifactId, {
      format: 'markdown',
      mode: 'copy',
    });
    expect(copied.fileId).toBe('drive-file-2');
    expect(uploadMethods).toEqual(['POST', 'PATCH', 'POST']);

    // 4. invalid_grant marks Drive disconnected & clears secret
    server.use(
      http.post('https://oauth2.googleapis.com/token', () => {
        return HttpResponse.json({ error: 'invalid_grant' }, { status: 400 });
      }),
    );
    await expect(
      uploadArtifactToDrive(uid, artifactId, { format: 'markdown', mode: 'copy' }),
    ).rejects.toBeInstanceOf(DriveDisconnectedError);

    const userAfterRevoke = (await getAdminDb().doc(`users/${uid}`).get()).data() as {
      settings: { drive: { connected: boolean } };
    };
    expect(userAfterRevoke.settings.drive.connected).toBe(false);
    expect((await getAdminDb().doc(`users/${uid}/secrets/googleDrive`).get()).exists).toBe(false);

    // 5. Re-seed secret and test explicit disconnect
    server.use(
      http.post('https://oauth2.googleapis.com/token', () => {
        return HttpResponse.json({
          access_token: 'access-token-3',
          expires_in: 3600,
          refresh_token: 'refresh-token-secret-2',
          token_type: 'Bearer',
        });
      }),
    );
    const connect2 = await connectGet(
      new NextRequest('http://localhost:3000/api/google/drive/connect', {
        headers: { Authorization: `Bearer ${idToken}` },
      }),
    );
    const state2 = new URL(
      ((await connect2.json()) as { data: { authUrl: string } }).data.authUrl,
    ).searchParams.get('state')!;
    await callbackGet(
      new NextRequest(
        `http://localhost:3000/api/google/drive/callback?code=c2&state=${encodeURIComponent(state2)}`,
      ),
    );

    const disconnectRes = await disconnectPost(
      new NextRequest('http://localhost:3000/api/google/drive/disconnect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      }),
    );
    expect(disconnectRes.status).toBe(200);
    expect(revoked).toBe(true);
    expect((await getAdminDb().doc(`users/${uid}/secrets/googleDrive`).get()).exists).toBe(false);
  });
});
