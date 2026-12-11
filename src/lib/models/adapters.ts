import type { ProviderId } from '@/types/domain';

export interface ModelInfo {
  provider: ProviderId;
  modelId: string;
  label: string;
  description?: string;
  recommended?: boolean;
  supportsStreaming: boolean;
  contextWindow: number;
}

export const BUILTIN_MODEL: ModelInfo = {
  provider: 'builtin',
  modelId: 'paperpulse-research-synthesizer',
  label: 'PaperPulse Academic Synthesizer (Built-in)',
  description: 'Deterministic grounded synthesis from verified academic indexes',
  supportsStreaming: true,
  contextWindow: 32000,
};

export interface CompletionRequest {
  provider: ProviderId;
  modelId: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  /** Ephemeral per-request user API key. Never logged or persisted. */
  ephemeralApiKey?: string;
  timeoutMs?: number;
}

export interface CompletionResponse {
  content: string;
  provider: ProviderId;
  modelId: string;
}

function scoreGeminiModel(modelId: string): number {
  const id = modelId.toLowerCase();
  if (id.includes('embedding') || id.includes('aqa') || id.includes('imagen')) return -100;
  let score = 0;
  if (id.includes('2.5')) score += 50;
  else if (id.includes('2.0')) score += 40;
  else if (id.includes('1.5')) score += 30;
  if (id.includes('pro')) score += 15;
  if (id.includes('flash')) score += 12;
  if (id.includes('lite')) score -= 5;
  if (id.includes('exp') || id.includes('preview')) score -= 3;
  return score;
}

/**
 * Fetches models accessible to the user's Gemini API key and recommends the best one.
 */
export async function fetchGeminiModels(apiKey: string): Promise<{
  models: ModelInfo[];
  recommendedModelId: string;
}> {
  const key = apiKey.trim();
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
    { signal: AbortSignal.timeout(12000) }
  );

  if (!res.ok) {
    throw new Error(`Gemini model discovery returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    models?: Array<{
      name: string;
      displayName?: string;
      description?: string;
      inputTokenLimit?: number;
      supportedGenerationMethods?: string[];
    }>;
  };

  const candidates = (data.models || [])
    .filter(
      (m) =>
        m.supportedGenerationMethods?.includes('generateContent') &&
        !m.name.toLowerCase().includes('embedding')
    )
    .map((m) => {
      const modelId = m.name.replace(/^models\//, '');
      return {
        provider: 'gemini' as const,
        modelId,
        label: m.displayName || modelId,
        description: m.description,
        supportsStreaming: true,
        contextWindow: m.inputTokenLimit ?? 128000,
        _score: scoreGeminiModel(modelId),
      };
    })
    .sort((a, b) => b._score - a._score);

  if (candidates.length === 0) {
    throw new Error('No generateContent-capable Gemini models found for this API key.');
  }

  const recommendedModelId = candidates[0]!.modelId;
  const models: ModelInfo[] = candidates.map(({ _score: _, ...m }, idx) => ({
    ...m,
    recommended: idx === 0,
  }));

  return { models, recommendedModelId };
}

function resolveGeminiKey(ephemeralKey?: string): string | undefined {
  if (ephemeralKey?.trim()) return ephemeralKey.trim();
  return process.env.GEMINI_API_KEY;
}

export async function generateCompletion(
  req: CompletionRequest
): Promise<CompletionResponse> {
  const timeoutMs = req.timeoutMs ?? 25000;
  const apiKey = resolveGeminiKey(req.ephemeralApiKey);

  if (req.provider === 'builtin' || !apiKey) {
    return {
      content: '',
      provider: 'builtin',
      modelId: BUILTIN_MODEL.modelId,
    };
  }

  let model = req.modelId;
  if (!model || model === BUILTIN_MODEL.modelId) {
    const discovered = await fetchGeminiModels(apiKey);
    model = discovered.recommendedModelId;
  }

  const callGemini = async (targetModel: string) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      targetModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
        generationConfig: {
          temperature: req.temperature ?? 0.3,
          maxOutputTokens: req.maxTokens ?? 2200,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  };

  let res = await callGemini(model);
  if (res.status === 404) {
    // Auto-recover by discovering models accessible to this key
    const discovered = await fetchGeminiModels(apiKey);
    model = discovered.recommendedModelId;
    res = await callGemini(model);
  }

  if (!res.ok) {
    throw new Error(`Gemini provider returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return {
    content: text,
    provider: 'gemini',
    modelId: model,
  };
}

export async function testGeminiConnection(
  ephemeralApiKey: string
): Promise<{
  ok: boolean;
  message: string;
  models?: ModelInfo[];
  recommendedModelId?: string;
}> {
  const key = ephemeralApiKey.trim();
  if (!key) {
    return { ok: false, message: 'Gemini API key is empty.' };
  }

  try {
    const { models, recommendedModelId } = await fetchGeminiModels(key);
    const ping = await generateCompletion({
      provider: 'gemini',
      modelId: recommendedModelId,
      systemPrompt: 'Reply with OK.',
      userPrompt: 'Ping',
      maxTokens: 16,
      ephemeralApiKey: key,
      timeoutMs: 12000,
    });

    return {
      ok: Boolean(ping.content),
      message: ping.content
        ? `Connected! Found ${models.length} accessible models. Recommended: ${recommendedModelId}.`
        : 'Empty response from Gemini.',
      models,
      recommendedModelId,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gemini connection failed.',
    };
  }
}
