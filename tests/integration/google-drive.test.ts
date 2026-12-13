// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest } from 'next/server';
import { getAdminAuth, getAdminDb, isEmulatorActive } from '@/lib/firebase/admin';
import { POST as connectPost } from '@/app/api/google/drive/connect/route';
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

describe.skipIf(!hasEmulators)('Google Drive Firebase upload integration (emulators + MSW)', () => {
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
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
  });

  it('connects Drive via Firebase access token, uploads MD/PDF/GDoc, handles duplicates, and disconnects', async () => {
    const uploadMethods: string[] = [];
    let folderCreated = false;
    let nextUploadId = 1;

    server.use(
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
    );

    // 1. Connect with Firebase-supplied Google access token
    const connectReq = new NextRequest('http://localhost:3000/api/google/drive/connect', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ accessToken: 'firebase-access-token-1' }),
    });
    const connectRes = await connectPost(connectReq);
    expect(connectRes.status, await connectRes.clone().text()).toBe(200);
    const connectJson = (await connectRes.json()) as { ok: true; data: { connected: boolean; email: string } };
    expect(connectJson.data.connected).toBe(true);
    expect(connectJson.data.email).toBe('drive-owner@example.com');
    expect(folderCreated).toBe(true);

    const secretSnap = await getAdminDb().doc(`users/${uid}/secrets/googleDrive`).get();
    expect(secretSnap.exists).toBe(true);

    // 2. Seed artifact & upload (gdoc -> duplicate -> replace -> copy)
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

    // 3. 401 on upload marks Drive disconnected & clears the stored token
    server.use(
      http.post('https://www.googleapis.com/upload/drive/v3/files', () => {
        return HttpResponse.json({ error: 'invalid_grant' }, { status: 401 });
      }),
    );
    await expect(
      uploadArtifactToDrive(uid, artifactId, { format: 'markdown', mode: 'copy' }),
    ).rejects.toBeInstanceOf(DriveDisconnectedError);

    const userAfterDisconnect = (await getAdminDb().doc(`users/${uid}`).get()).data() as {
      settings: { drive: { connected: boolean } };
    };
    expect(userAfterDisconnect.settings.drive.connected).toBe(false);
    expect((await getAdminDb().doc(`users/${uid}/secrets/googleDrive`).get()).exists).toBe(false);

    // 4. Explicit disconnect is a no-op success when already disconnected
    const disconnectRes = await disconnectPost(
      new NextRequest('http://localhost:3000/api/google/drive/disconnect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      }),
    );
    expect(disconnectRes.status).toBe(200);
  });
});
