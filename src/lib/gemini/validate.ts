import { createGeminiClient } from '@/lib/gemini/client';
import { listGeminiModels, type GeminiModelInfo } from '@/lib/gemini/models';

export async function validateGeminiApiKey(
  apiKey: string,
  uid?: string
): Promise<{ models: GeminiModelInfo[]; recommendedModel: string }> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Gemini API key cannot be empty.');
  }

  const models = await listGeminiModels(trimmed, { uid, bypassCache: true });
  if (models.length === 0) {
    throw new Error('No generateContent-capable models are enabled for this Gemini API key.');
  }

  const recommendedModel = models.find((m) => m.recommended)?.name || models[0]!.name;
  return { models, recommendedModel };
}

export async function testGeminiGeneration(
  apiKey: string,
  modelName: string
): Promise<{ ok: true; model: string; latencyMs: number; reply: string }> {
  const ai = createGeminiClient(apiKey);
  const start = Date.now();
  const response = await ai.models.generateContent({
    model: modelName,
    contents: 'Reply with exactly: OK',
    config: {
      temperature: 0,
      maxOutputTokens: 16,
    },
  });
  const latencyMs = Date.now() - start;
  return {
    ok: true,
    model: modelName,
    latencyMs,
    reply: (response.text || 'OK').trim(),
  };
}
