import { z } from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1, 'Required for Firebase client Auth'),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1, 'Required for Firebase client Auth'),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1, 'Required for Firebase client Firestore'),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().min(1).optional(),
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().min(1).optional(),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().min(1, 'Required for Firebase client SDK'),
  NEXT_PUBLIC_SITE_URL: z.string().url().default('http://localhost:3000'),
  NEXT_PUBLIC_FEATURE_BOT_BUILDER: z.enum(['true', 'false']).default('false'),
});

const serverSecretsSchema = z.object({
  FIREBASE_ADMIN_PROJECT_ID: z.string().min(1).optional(),
  FIREBASE_ADMIN_CLIENT_EMAIL: z.string().min(1).optional(),
  FIREBASE_ADMIN_PRIVATE_KEY: z.string().min(1).optional(),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().min(1).optional(),
  SECRETS_ENCRYPTION_KEY: z
    .string()
    .min(1, '32-byte base64 AES-256-GCM encryption key is required')
    .refine(
      (val) => {
        try {
          return Buffer.from(val, 'base64').length === 32;
        } catch {
          return false;
        }
      },
      { message: 'SECRETS_ENCRYPTION_KEY must be base64 encoding of exactly 32 bytes' }
    ),
  GOOGLE_OAUTH_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().min(1).optional(),
  GOOGLE_OAUTH_REDIRECT_URI: z.string().url().optional(),
  CRON_SECRET: z.string().min(16, 'CRON_SECRET must be at least 16 characters'),
  INTERNAL_SIGNING_SECRET: z
    .string()
    .min(16, 'INTERNAL_SIGNING_SECRET must be at least 16 characters'),
  FEATURE_BOT_BUILDER: z.enum(['true', 'false']).default('false'),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = PublicEnv & z.infer<typeof serverSecretsSchema>;

function formatZodIssues(err: z.ZodError): string {
  return err.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`).join('\n');
}

export function getPublicEnv(): {
  NEXT_PUBLIC_FIREBASE_API_KEY?: string;
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?: string;
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?: string;
  NEXT_PUBLIC_FIREBASE_APP_ID?: string;
  NEXT_PUBLIC_SITE_URL: string;
  NEXT_PUBLIC_FEATURE_BOT_BUILDER: 'true' | 'false';
} {
  return {
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000',
    NEXT_PUBLIC_FEATURE_BOT_BUILDER:
      process.env.NEXT_PUBLIC_FEATURE_BOT_BUILDER === 'true' ? 'true' : 'false',
  };
}

export function isFirebaseClientConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(
    env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      env.NEXT_PUBLIC_FIREBASE_APP_ID
  );
}

export function validatePublicEnvOrThrow(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000',
    NEXT_PUBLIC_FEATURE_BOT_BUILDER:
      process.env.NEXT_PUBLIC_FEATURE_BOT_BUILDER === 'true' ? 'true' : 'false',
  });
  if (!parsed.success) {
    throw new Error(`Missing or invalid public environment variables:\n${formatZodIssues(parsed.error)}`);
  }
  return parsed.data;
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error('getServerEnv() must never be called in browser code.');
  }

  const pubParsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000',
    NEXT_PUBLIC_FEATURE_BOT_BUILDER:
      process.env.NEXT_PUBLIC_FEATURE_BOT_BUILDER === 'true' ? 'true' : 'false',
  });

  const srvParsed = serverSecretsSchema.safeParse({
    FIREBASE_ADMIN_PROJECT_ID: process.env.FIREBASE_ADMIN_PROJECT_ID,
    FIREBASE_ADMIN_CLIENT_EMAIL: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    FIREBASE_ADMIN_PRIVATE_KEY: process.env.FIREBASE_ADMIN_PRIVATE_KEY,
    FIREBASE_SERVICE_ACCOUNT_JSON: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    SECRETS_ENCRYPTION_KEY: process.env.SECRETS_ENCRYPTION_KEY,
    GOOGLE_OAUTH_CLIENT_ID: process.env.GOOGLE_OAUTH_CLIENT_ID,
    GOOGLE_OAUTH_CLIENT_SECRET: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    GOOGLE_OAUTH_REDIRECT_URI: process.env.GOOGLE_OAUTH_REDIRECT_URI,
    CRON_SECRET: process.env.CRON_SECRET,
    INTERNAL_SIGNING_SECRET: process.env.INTERNAL_SIGNING_SECRET,
    FEATURE_BOT_BUILDER: process.env.FEATURE_BOT_BUILDER === 'true' ? 'true' : 'false',
  });

  const issues: string[] = [];
  if (!pubParsed.success) issues.push(formatZodIssues(pubParsed.error));
  if (!srvParsed.success) issues.push(formatZodIssues(srvParsed.error));

  const isEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
  const hasAdmin =
    isEmulator ||
    (srvParsed.success &&
      (Boolean(srvParsed.data.FIREBASE_SERVICE_ACCOUNT_JSON) ||
        Boolean(
          srvParsed.data.FIREBASE_ADMIN_PROJECT_ID &&
            srvParsed.data.FIREBASE_ADMIN_CLIENT_EMAIL &&
            srvParsed.data.FIREBASE_ADMIN_PRIVATE_KEY
        )));

  if (!hasAdmin) {
    issues.push(
      '  - FIREBASE_ADMIN_*: Set FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_ADMIN_PROJECT_ID + FIREBASE_ADMIN_CLIENT_EMAIL + FIREBASE_ADMIN_PRIVATE_KEY'
    );
  }

  if (issues.length > 0 || !pubParsed.success || !srvParsed.success) {
    throw new Error(`Missing or invalid environment variables:\n${issues.join('\n')}`);
  }

  return { ...pubParsed.data, ...srvParsed.data };
}

export function validateStartupConfig(): {
  ok: boolean;
  missingVars: string[];
  hasAdminCredentials: boolean;
  hasEncryptionKey: boolean;
  hasDriveOAuth: boolean;
} {
  const requiredClient = [
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
    'NEXT_PUBLIC_FIREBASE_APP_ID',
  ] as const;

  const missingVars: string[] = requiredClient.filter((k) => !process.env[k]);

  const hasAdminCredentials = Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (process.env.FIREBASE_ADMIN_PROJECT_ID &&
        process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
        process.env.FIREBASE_ADMIN_PRIVATE_KEY)
  );
  if (!hasAdminCredentials) {
    missingVars.push('FIREBASE_ADMIN_* or FIREBASE_SERVICE_ACCOUNT_JSON');
  }

  const hasEncryptionKey = Boolean(
    process.env.SECRETS_ENCRYPTION_KEY &&
      Buffer.from(process.env.SECRETS_ENCRYPTION_KEY, 'base64').length === 32
  );
  if (!hasEncryptionKey) {
    missingVars.push('SECRETS_ENCRYPTION_KEY');
  }

  const hasDriveOAuth = Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID &&
      process.env.GOOGLE_OAUTH_CLIENT_SECRET &&
      process.env.GOOGLE_OAUTH_REDIRECT_URI
  );

  return {
    ok: missingVars.length === 0,
    missingVars,
    hasAdminCredentials,
    hasEncryptionKey,
    hasDriveOAuth,
  };
}
