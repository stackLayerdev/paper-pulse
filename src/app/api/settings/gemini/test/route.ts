import { z } from 'zod';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import { requireUser } from '@/lib/auth/require-user';
import { getOrCreateUserDoc } from '@/lib/firebase/user-settings';
import { classifyGeminiError, getUserGeminiApiKey } from '@/lib/gemini/client';
import { testGeminiGeneration } from '@/lib/gemini/validate';

export const runtime = 'nodejs';

const testSchema = z.object({
  model: z.string().trim().min(1).max(160).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const rl = checkRateLimit(`gemini-test:${user.uid}`, 15, 60_000);
    if (!rl.allowed) {
      return apiError('Too many test requests. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    const body = await request.json().catch(() => ({}));
    const parsed = testSchema.parse(body);

    const userDoc = await getOrCreateUserDoc(user);
    const apiKey = await getUserGeminiApiKey(user.uid);
    const modelName = parsed.model || userDoc.settings.gemini.selectedModel;

    if (!modelName) {
      return apiError('Please select a Gemini model first.', 400, 'MODEL_NOT_SELECTED');
    }

    try {
      const result = await testGeminiGeneration(apiKey, modelName);
      return apiSuccess(result);
    } catch (err) {
      const classified = classifyGeminiError(err);
      return apiError(classified.message, classified.status, classified.code);
    }
  } catch (err) {
    return handleApiError(err);
  }
}
