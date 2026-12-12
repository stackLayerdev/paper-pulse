import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import { randomBytes } from 'node:crypto';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { clearAllGeminiModelCache } from '@/lib/gemini/models';
import { GET as getSettings, PATCH as patchSettings } from '@/app/api/settings/route';
import { POST as saveGemini, DELETE as deleteGemini } from '@/app/api/settings/gemini/route';
import { GET as getGeminiModels } from '@/app/api/gemini/models/route';
import { POST as testGemini } from '@/app/api/settings/gemini/test/route';

const RUN_EMULATOR = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST
);

let currentModelsResponse = [
  {
    name: 'models/gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    description: 'Fast model',
    inputTokenLimit: 1000000,
    outputTokenLimit: 8192,
    supportedGenerationMethods: ['generateContent'],
  },
  {
    name: 'models/gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    description: 'Reasoning model',
    inputTokenLimit: 2000000,
    outputTokenLimit: 8192,
    supportedGenerationMethods: ['generateContent'],
  },
  {
    name: 'models/text-embedding-004',
    displayName: 'Embedding 004',
    description: 'Embedding only',
    inputTokenLimit: 2048,
    outputTokenLimit: 1,
    supportedGenerationMethods: ['embedContent'],
  },
];

const server = setupServer(
  http.get('https://generativelanguage.googleapis.com/:apiVersion/models', ({ request }) => {
    const key =
      request.headers.get('x-goog-api-key') ||
      new URL(request.url).searchParams.get('key') ||
      '';
    if (key === 'INVALID_TEST_KEY') {
      return HttpResponse.json(
        { error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } },
        { status: 400 }
      );
    }
    return HttpResponse.json({ models: currentModelsResponse });
  }),
  http.get('http://169.254.169.254/*', () => HttpResponse.text('Not Found', { status: 404 })),
  http.get('http://metadata.google.internal/*', () =>
    HttpResponse.text('Not Found', { status: 404 })
  ),
  http.post(
    'https://generativelanguage.googleapis.com/:apiVersion/models/:modelAction',
    () => {
      return HttpResponse.json({
        candidates: [
          { content: { parts: [{ text: 'OK' }], role: 'model' }, finishReason: 'STOP' },
        ],
      });
    }
  )
);

async function createEmulatorUserToken(email: string): Promise<{ uid: string; idToken: string }> {
  const auth = getAdminAuth();
  const userRecord = await auth.createUser({ email, displayName: email.split('@')[0] });
  const customToken = await auth.createCustomToken(userRecord.uid);
  const res = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    }
  );
  const data = (await res.json()) as { idToken: string };
  return { uid: userRecord.uid, idToken: data.idToken };
}

describe.skipIf(!RUN_EMULATOR)('Settings & Gemini Integration (Emulators + MSW)', () => {
  const originalKey = process.env.SECRETS_ENCRYPTION_KEY;

  beforeAll(async () => {
    process.env.SECRETS_ENCRYPTION_KEY = randomBytes(32).toString('base64');
    await getAdminDb().doc('_health/boot').set({ ok: true });
    server.listen();
  });

  beforeEach(() => {
    clearAllGeminiModelCache();
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
    process.env.SECRETS_ENCRYPTION_KEY = originalKey;
  });

  it('encrypts valid Gemini key, never returns plaintext, rejects invalid key, and isolates users', async () => {
    const userA = await createEmulatorUserToken('user-a@paperpilot.test');
    const userB = await createEmulatorUserToken('user-b@paperpilot.test');

    // Invalid key rejected
    const badRes = await saveGemini(
      new Request('http://localhost:3000/api/settings/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.idToken}`,
        },
        body: JSON.stringify({ apiKey: 'INVALID_TEST_KEY' }),
      })
    );
    expect(badRes.status).toBe(400);
    const badJson = (await badRes.json()) as { ok: boolean; error: { code: string } };
    expect(badJson.ok).toBe(false);
    expect(badJson.error.code).toBe('INVALID_KEY');

    // Valid key saved & encrypted
    const validKey = 'AIzaSyValidIntegrationTestKey9876';
    const saveRes = await saveGemini(
      new Request('http://localhost:3000/api/settings/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.idToken}`,
        },
        body: JSON.stringify({ apiKey: validKey }),
      })
    );
    const saveText = await saveRes.text();
    expect(saveRes.status, saveText).toBe(200);
    expect(saveText).not.toContain(validKey);
    const saveJson = JSON.parse(saveText) as {
      ok: boolean;
      data: { gemini: { connected: boolean; keyLast4: string; selectedModel: string } };
    };
    expect(saveJson.data.gemini.connected).toBe(true);
    expect(saveJson.data.gemini.keyLast4).toBe('9876');

    // Secret stored encrypted in Firestore
    const secretSnap = await getAdminDb().doc(`users/${userA.uid}/secrets/gemini`).get();
    expect(secretSnap.exists).toBe(true);
    expect(JSON.stringify(secretSnap.data())).not.toContain(validKey);

    // Second user cannot read first user's secret or settings
    const bSettingsRes = await getSettings(
      new Request('http://localhost:3000/api/settings', {
        headers: { Authorization: `Bearer ${userB.idToken}` },
      })
    );
    const bSettingsJson = (await bSettingsRes.json()) as {
      data: { settings: { gemini: { connected: boolean } } };
    };
    expect(bSettingsJson.data.settings.gemini.connected).toBe(false);

    // Models endpoint filters to generateContent only
    const modelsRes = await getGeminiModels(
      new Request('http://localhost:3000/api/gemini/models', {
        headers: { Authorization: `Bearer ${userA.idToken}` },
      })
    );
    expect(modelsRes.status).toBe(200);
    const modelsJson = (await modelsRes.json()) as {
      data: { models: Array<{ name: string }>; missingSelectedModel: boolean };
    };
    expect(modelsJson.data.models.map((m) => m.name)).toEqual([
      'gemini-2.5-flash',
      'gemini-2.5-pro',
    ]);
    expect(modelsJson.data.missingSelectedModel).toBe(false);

    // Test connection works
    const testRes = await testGemini(
      new Request('http://localhost:3000/api/settings/gemini/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.idToken}`,
        },
        body: JSON.stringify({ model: 'gemini-2.5-pro' }),
      })
    );
    expect(testRes.status).toBe(200);
    const testJson = (await testRes.json()) as { data: { ok: boolean; reply: string } };
    expect(testJson.data.ok).toBe(true);

    // PATCH settings persists across re-read
    await patchSettings(
      new Request('http://localhost:3000/api/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.idToken}`,
        },
        body: JSON.stringify({
          gemini: { selectedModel: 'gemini-2.5-pro' },
          topics: [{ keyword: 'agents', weight: 5 }],
          digest: { papersToRead: 7, scheduleTime: '08:15', timezone: 'America/New_York', enabled: true },
        }),
      })
    );

    const rereadRes = await getSettings(
      new Request('http://localhost:3000/api/settings', {
        headers: { Authorization: `Bearer ${userA.idToken}` },
      })
    );
    const rereadJson = (await rereadRes.json()) as {
      data: {
        settings: {
          gemini: { selectedModel: string };
          digest: { papersToRead: number; scheduleTime: string; enabled: boolean };
        };
      };
    };
    expect(rereadJson.data.settings.gemini.selectedModel).toBe('gemini-2.5-pro');
    expect(rereadJson.data.settings.digest.papersToRead).toBe(7);
    expect(rereadJson.data.settings.digest.scheduleTime).toBe('08:15');
    expect(rereadJson.data.settings.digest.enabled).toBe(true);

    // Detect missing selectedModel when live list changes
    currentModelsResponse = [currentModelsResponse[0]!];
    const refreshModelsRes = await getGeminiModels(
      new Request('http://localhost:3000/api/gemini/models?refresh=true', {
        headers: { Authorization: `Bearer ${userA.idToken}` },
      })
    );
    const refreshModelsJson = (await refreshModelsRes.json()) as {
      data: { missingSelectedModel: boolean };
    };
    expect(refreshModelsJson.data.missingSelectedModel).toBe(true);

    // Disconnect deletes secret
    const delRes = await deleteGemini(
      new Request('http://localhost:3000/api/settings/gemini', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${userA.idToken}` },
      })
    );
    expect(delRes.status).toBe(200);
    const afterDelSnap = await getAdminDb().doc(`users/${userA.uid}/secrets/gemini`).get();
    expect(afterDelSnap.exists).toBe(false);
  }, 20_000);
});
