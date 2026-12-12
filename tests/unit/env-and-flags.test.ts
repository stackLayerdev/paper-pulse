import { describe, it, expect, afterEach } from 'vitest';
import { getServerEnv } from '@/lib/env';
import { isBotBuilderEnabled } from '@/lib/flags';
import { GET as builderGet, POST as builderPost } from '@/app/api/builder/route';

describe('Environment Validation & Feature Flags', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('lists missing required environment variables clearly', () => {
    delete process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    delete process.env.SECRETS_ENCRYPTION_KEY;
    delete process.env.CRON_SECRET;

    expect(() => getServerEnv()).toThrow(/NEXT_PUBLIC_FIREBASE_API_KEY/);
    expect(() => getServerEnv()).toThrow(/SECRETS_ENCRYPTION_KEY/);
  });

  it('keeps FEATURE_BOT_BUILDER off by default and returns 404 on /api/builder', async () => {
    delete process.env.FEATURE_BOT_BUILDER;
    delete process.env.NEXT_PUBLIC_FEATURE_BOT_BUILDER;
    expect(isBotBuilderEnabled()).toBe(false);

    const getRes = await builderGet();
    expect(getRes.status).toBe(404);

    const postRes = await builderPost();
    expect(postRes.status).toBe(404);
  });

  it('enables builder flag only when explicitly set to true', () => {
    process.env.FEATURE_BOT_BUILDER = 'true';
    expect(isBotBuilderEnabled()).toBe(true);
  });
});
