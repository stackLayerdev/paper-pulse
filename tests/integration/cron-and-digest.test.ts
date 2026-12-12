// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest } from 'next/server';
import { getAdminAuth, getAdminDb, isEmulatorActive } from '@/lib/firebase/admin';
import { GET as cronGet } from '@/app/api/cron/dispatch/route';
import { executeDailyDigestRun } from '@/lib/agents/runtime';
import { buildDailyResearchDigestAgent } from '@/lib/agents/builtin/daily-research-digest';
import { encryptSecret } from '@/lib/crypto/secrets';
import { DEFAULT_USER_SETTINGS } from '@/types/domain';

const hasEmulators = isEmulatorActive();
const server = setupServer();

describe.skipIf(!hasEmulators)('Cron & Daily Digest Integration (Emulators + MSW)', () => {
  const uid = 'digest-integration-user';

  beforeAll(async () => {
    await getAdminDb().doc('_health/boot').set({ ok: true });
    server.listen();

    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'demo-api-key';
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = 'localhost';
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'paperpilot-emulator';
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '1:123456:web:abcdef';
    process.env.SECRETS_ENCRYPTION_KEY = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env.INTERNAL_SIGNING_SECRET = 'test-internal-secret-0123456789abcdef';
    process.env.CRON_SECRET = 'test-cron-secret-0123456789abcdef';
    process.env.ARXIV_API_BASE_URL = 'https://export.arxiv.org/api/query';

    const auth = getAdminAuth();
    try {
      await auth.deleteUser(uid);
    } catch {
      // ignore
    }
    await auth.createUser({ uid, email: 'digest@example.com' });

    const encrypted = encryptSecret('fake-gemini-key-for-msw', { aad: `${uid}:gemini` });
    await getAdminDb().doc(`users/${uid}/secrets/gemini`).set(encrypted);
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
  });

  it('rejects cron without valid CRON_SECRET', async () => {
    const req = new NextRequest('http://localhost:3000/api/cron/dispatch', {
      headers: { Authorization: 'Bearer wrong-secret' },
    });
    const res = await cronGet(req);
    expect(res.status).toBe(401);
  });

  it('executes full Daily Digest run and enforces scheduled idempotency', async () => {
    server.use(
      http.get('https://export.arxiv.org/api/query', () => {
        return new HttpResponse(
          `<feed>
            <entry>
              <id>http://arxiv.org/abs/2501.99999v1</id>
              <title>Agentic Research Paper</title>
              <summary>We build autonomous AI agents.</summary>
              <published>2026-12-12T00:00:00Z</published>
              <author><name>Jane Doe</name></author>
              <category term="cs.AI" />
            </entry>
          </feed>`,
          { headers: { 'Content-Type': 'application/atom+xml' } },
        );
      }),
      http.get('https://huggingface.co/api/daily_papers', () => {
        return HttpResponse.json([]);
      }),
      http.get('https://arxiv.org/html/2501.99999v1', () => {
        return new HttpResponse('<html><body>' + 'Full paper text. '.repeat(60) + '</body></html>');
      }),
      http.head('https://arxiv.org/abs/2501.99999v1', () => {
        return new HttpResponse(null, { status: 200 });
      }),
      http.post(/https:\/\/generativelanguage\.googleapis\.com\/.*:generateContent/, () => {
        return HttpResponse.json({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      papers: [{ arxivId: '2501.99999v1', keywords: ['ai agent'] }],
                      tldr: 'Builds autonomous AI agents.',
                      problem: 'Manual paper triage is slow.',
                      method: 'Deterministic ranking + LLM reading.',
                      results: 'High precision.',
                      limitations: 'Single-day window.',
                      whyItMatters: 'Saves researcher time.',
                      keyTerms: ['ai agent'],
                      codeOrDataLinks: [],
                    }),
                  },
                ],
                role: 'model',
              },
              finishReason: 'STOP',
            },
          ],
        });
      }),
    );

    const agent = buildDailyResearchDigestAgent();
    const first = await executeDailyDigestRun({
      uid,
      agent,
      settings: {
        ...DEFAULT_USER_SETTINGS,
        gemini: { ...DEFAULT_USER_SETTINGS.gemini, connected: true, selectedModel: 'models/gemini-2.5-flash' },
      },
      trigger: 'schedule',
    });

    expect(first.runId).toBeTruthy();
    expect(first.artifactId).toBeTruthy();

    const artifactSnap = await getAdminDb().doc(`users/${uid}/artifacts/${first.artifactId}`).get();
    expect(artifactSnap.exists).toBe(true);
    expect((artifactSnap.data() as { markdown: string }).markdown).toContain(
      'https://arxiv.org/abs/2501.99999v1',
    );

    // Second scheduled trigger same day must be idempotent
    const second = await executeDailyDigestRun({
      uid,
      agent,
      settings: {
        ...DEFAULT_USER_SETTINGS,
        gemini: { ...DEFAULT_USER_SETTINGS.gemini, connected: true, selectedModel: 'models/gemini-2.5-flash' },
      },
      trigger: 'schedule',
    });
    expect(second.runId).toBe(first.runId);
  });
});
