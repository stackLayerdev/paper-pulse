import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { requireUser } from '@/lib/auth/require-user';
import { getOrCreateUserDoc } from '@/lib/firebase/user-settings';
import { classifyGeminiError, getUserGeminiApiKey } from '@/lib/gemini/client';
import { listGeminiModels } from '@/lib/gemini/models';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const bypassCache = url.searchParams.get('refresh') === 'true';

    const userDoc = await getOrCreateUserDoc(user);
    const apiKey = await getUserGeminiApiKey(user.uid);

    let models;
    try {
      models = await listGeminiModels(apiKey, { uid: user.uid, bypassCache });
    } catch (err) {
      const classified = classifyGeminiError(err);
      return apiError(classified.message, classified.status, classified.code);
    }

    const selectedModel = userDoc.settings.gemini.selectedModel;
    const missingSelectedModel = Boolean(
      selectedModel && !models.some((m) => m.name === selectedModel)
    );

    return apiSuccess({
      models,
      selectedModel,
      missingSelectedModel,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
