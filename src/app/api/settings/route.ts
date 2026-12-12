import { z } from 'zod';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import { requireUser } from '@/lib/auth/require-user';
import { getOrCreateUserDoc, updateUserDocFields } from '@/lib/firebase/user-settings';
import { isValidTimeZone, parseScheduleTime } from '@/lib/scheduler/next-run';

export const runtime = 'nodejs';

const topicSchema = z.object({
  keyword: z.string().trim().min(1).max(64),
  weight: z.number().int().min(1).max(5),
});

const patchSettingsSchema = z.object({
  profile: z
    .object({
      displayName: z.string().trim().min(1).max(80).optional(),
      timezone: z
        .string()
        .refine(isValidTimeZone, { message: 'Invalid IANA timezone' })
        .optional(),
      onboardingCompleted: z.boolean().optional(),
      onboardingDismissed: z.boolean().optional(),
    })
    .optional(),
  gemini: z
    .object({
      selectedModel: z.string().trim().min(1).max(160).optional(),
    })
    .optional(),
  drive: z
    .object({
      defaultFormat: z.enum(['gdoc', 'pdf', 'markdown']).optional(),
    })
    .optional(),
  topics: z.array(topicSchema).max(50).optional(),
  excludedKeywords: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  sources: z
    .object({
      arxivCategories: z.array(z.string().trim().min(2).max(24)).min(1).max(20).optional(),
      huggingFaceDaily: z.boolean().optional(),
    })
    .optional(),
  digest: z
    .object({
      papersToRead: z.number().int().min(1).max(15).optional(),
      maxPapersConsidered: z.number().int().min(10).max(200).optional(),
      scheduleTime: z
        .string()
        .refine(
          (v) => {
            try {
              parseScheduleTime(v);
              return true;
            } catch {
              return false;
            }
          },
          { message: 'scheduleTime must be HH:mm (24-hour)' }
        )
        .optional(),
      timezone: z
        .string()
        .refine(isValidTimeZone, { message: 'Invalid IANA timezone' })
        .optional(),
      enabled: z.boolean().optional(),
      autoSaveToDrive: z.boolean().optional(),
    })
    .optional(),
  ui: z
    .object({
      theme: z.enum(['system', 'dark', 'light']).optional(),
    })
    .optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const userDoc = await getOrCreateUserDoc(user);
    return apiSuccess(userDoc);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser(request);
    const rl = checkRateLimit(`settings:${user.uid}`, 40, 60_000);
    if (!rl.allowed) {
      return apiError('Rate limit exceeded. Please wait a moment.', 429, 'RATE_LIMITED');
    }

    const body = await request.json();
    const parsed = patchSettingsSchema.parse(body);

    // Ensure user doc exists first
    const current = await getOrCreateUserDoc(user);

    const updated = await updateUserDocFields(user.uid, {
      profile: parsed.profile,
      settings: {
        ...(parsed.gemini
          ? {
              gemini: {
                ...current.settings.gemini,
                selectedModel: parsed.gemini.selectedModel ?? current.settings.gemini.selectedModel,
              },
            }
          : {}),
        ...(parsed.drive
          ? {
              drive: {
                ...current.settings.drive,
                defaultFormat: parsed.drive.defaultFormat ?? current.settings.drive.defaultFormat,
              },
            }
          : {}),
        ...(parsed.topics !== undefined ? { topics: parsed.topics } : {}),
        ...(parsed.excludedKeywords !== undefined
          ? { excludedKeywords: parsed.excludedKeywords }
          : {}),
        ...(parsed.sources
          ? {
              sources: {
                ...current.settings.sources,
                ...parsed.sources,
              },
            }
          : {}),
        ...(parsed.digest
          ? {
              digest: {
                ...current.settings.digest,
                ...parsed.digest,
              },
            }
          : {}),
        ...(parsed.ui
          ? {
              ui: {
                ...current.settings.ui,
                ...parsed.ui,
              },
            }
          : {}),
      },
    });

    return apiSuccess(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
