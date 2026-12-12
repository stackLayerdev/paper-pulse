import { z } from 'zod';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import { requireUser } from '@/lib/auth/require-user';
import { encryptSecret } from '@/lib/crypto/secrets';
import { getAdminDb } from '@/lib/firebase/admin';
import { getOrCreateUserDoc, updateUserDocFields } from '@/lib/firebase/user-settings';
import { classifyGeminiError } from '@/lib/gemini/client';
import { invalidateGeminiModelCache } from '@/lib/gemini/models';
import { validateGeminiApiKey } from '@/lib/gemini/validate';

export const runtime = 'nodejs';

const saveGeminiSchema = z.object({
  apiKey: z.string().trim().min(10, 'API key appears too short').max(300),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const rl = checkRateLimit(`gemini-save:${user.uid}`, 10, 60_000);
    if (!rl.allowed) {
      return apiError('Too many validation attempts. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    const body = await request.json();
    const { apiKey } = saveGeminiSchema.parse(body);

    let models;
    let recommendedModel;
    try {
      const validated = await validateGeminiApiKey(apiKey, user.uid);
      models = validated.models;
      recommendedModel = validated.recommendedModel;
    } catch (err) {
      const classified = classifyGeminiError(err);
      return apiError(classified.message, classified.status, classified.code);
    }

    const encrypted = encryptSecret(apiKey, { aad: `${user.uid}:gemini` });
    const db = getAdminDb();
    await db.doc(`users/${user.uid}/secrets/gemini`).set({
      ...encrypted,
      updatedAt: Date.now(),
    });

    const current = await getOrCreateUserDoc(user);
    const currentSelected = current.settings.gemini.selectedModel;
    const keepSelected =
      currentSelected && models.some((m) => m.name === currentSelected)
        ? currentSelected
        : recommendedModel;

    const updated = await updateUserDocFields(user.uid, {
      settings: {
        gemini: {
          connected: true,
          selectedModel: keepSelected,
          lastValidatedAt: Date.now(),
          keyLast4: apiKey.slice(-4),
        },
      },
    });

    return apiSuccess({
      gemini: updated.settings.gemini,
      models,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser(request);
    const db = getAdminDb();
    await db.doc(`users/${user.uid}/secrets/gemini`).delete();
    invalidateGeminiModelCache(user.uid);

    const updated = await updateUserDocFields(user.uid, {
      settings: {
        gemini: {
          connected: false,
          selectedModel: null,
          lastValidatedAt: null,
          keyLast4: null,
        },
      },
    });

    return apiSuccess({ gemini: updated.settings.gemini });
  } catch (err) {
    return handleApiError(err);
  }
}
