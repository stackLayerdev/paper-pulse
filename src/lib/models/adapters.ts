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
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
  };
}

function estimateGeminiCostUsd(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const isPro = modelId.toLowerCase().includes('pro');
  const inRate = isPro ? 1.25 / 1_000_000 : 0.15 / 1_000_000;
  const outRate = isPro ? 5.0 / 1_000_000 : 0.6 / 1_000_000;
  return Number((inputTokens * inRate + outputTokens * outRate).toFixed(6));
}

const EXCLUDED_MODEL_PATTERNS = [
  'embedding',
  'aqa',
  'imagen',
  'veo',
  'tts',
  'audio',
  'robotics',
  'computer-use',
  'gemma',
  'learnlm',
  'nano-banana',
  'deep-research',
];

function isTextGeminiModel(modelId: string): boolean {
  const id = modelId.toLowerCase();
  if (!id.startsWith('gemini-')) return false;
  return !EXCLUDED_MODEL_PATTERNS.some((pat) => id.includes(pat));
}

function scoreGeminiModel(modelId: string): number {
  const id = modelId.toLowerCase();
  let score = 0;
  if (id.includes('2.5')) score += 60;
  else if (id.includes('2.0')) score += 45;
  else if (id.includes('1.5')) score += 30;
  if (id.includes('flash')) score += 20;
  if (id.includes('pro')) score += 15;
  if (id.includes('lite')) score -= 8;
  // Prefer stable GA aliases over dated/exp/preview snapshots
  if (id.includes('exp') || id.includes('preview') || id.includes('latest')) score -= 12;
  if (/-\d{3}$/.test(id) || /-\d{4}$/.test(id)) score -= 5;
  return score;
}

/**
 * Fetches models accessible to the user's Gemini API key and ranks them.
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
    .filter((m) => {
      const modelId = m.name.replace(/^models\//, '');
      return (
        m.supportedGenerationMethods?.includes('generateContent') &&
        isTextGeminiModel(modelId)
      );
    })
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
    throw new Error('No generateContent-capable Gemini text models found for this API key.');
  }

  const recommendedModelId = candidates[0]!.modelId;
  const models: ModelInfo[] = candidates.map((item, idx) => ({
    provider: item.provider,
    modelId: item.modelId,
    label: item.label,
    description: item.description,
    supportsStreaming: item.supportsStreaming,
    contextWindow: item.contextWindow,
    recommended: idx === 0,
  }));

  return { models, recommendedModelId };
}

function resolveGeminiKey(ephemeralKey?: string): string | undefined {
  if (ephemeralKey?.trim()) return ephemeralKey.trim();
  return process.env.GEMINI_API_KEY;
}

async function callGeminiGenerateContent(params: {
  apiKey: string;
  modelId: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs: number;
}): Promise<Response> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.modelId
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: params.systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
      generationConfig: {
        temperature: params.temperature ?? 0.3,
        maxOutputTokens: params.maxTokens ?? 2200,
      },
    }),
    signal: AbortSignal.timeout(params.timeoutMs),
  });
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
  if (!model || model === BUILTIN_MODEL.modelId || model === 'auto-recommended') {
    const discovered = await fetchGeminiModels(apiKey);
    model = discovered.recommendedModelId;
  }

  let res = await callGeminiGenerateContent({
    apiKey,
    modelId: model,
    systemPrompt: req.systemPrompt,
    userPrompt: req.userPrompt,
    temperature: req.temperature,
    maxTokens: req.maxTokens,
    timeoutMs,
  });

  if (res.status === 404) {
    // Fallback across top accessible models for this key
    const discovered = await fetchGeminiModels(apiKey);
    for (const candidate of discovered.models.slice(0, 5)) {
      if (candidate.modelId === model) continue;
      const retry = await callGeminiGenerateContent({
        apiKey,
        modelId: candidate.modelId,
        systemPrompt: req.systemPrompt,
        userPrompt: req.userPrompt,
        temperature: req.temperature,
        maxTokens: req.maxTokens,
        timeoutMs,
      });
      if (retry.ok) {
        res = retry;
        model = candidate.modelId;
        break;
      }
    }
  }

  if (!res.ok) {
    throw new Error(`Gemini provider returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
  };
  const text = (data.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text)
    .filter(Boolean)
    .join('\n')
    .trim();
  const inputTokens = data.usageMetadata?.promptTokenCount ?? 0;
  const outputTokens = data.usageMetadata?.candidatesTokenCount ?? 0;
  const totalTokens = data.usageMetadata?.totalTokenCount ?? inputTokens + outputTokens;

  return {
    content: text,
    provider: 'gemini',
    modelId: model,
    usage:
      totalTokens > 0
        ? {
            inputTokens,
            outputTokens,
            totalTokens,
            estimatedCostUsd: estimateGeminiCostUsd(model, inputTokens, outputTokens),
          }
        : undefined,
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
    const { models } = await fetchGeminiModels(key);

    // Probe top candidates until one responds cleanly on :generateContent
    let verifiedModelId: string | null = null;
    let lastStatus = 0;

    for (const candidate of models.slice(0, 6)) {
      const res = await callGeminiGenerateContent({
        apiKey: key,
        modelId: candidate.modelId,
        systemPrompt: 'Reply with OK.',
        userPrompt: 'Ping',
        maxTokens: 16,
        timeoutMs: 12000,
      });
      if (res.ok) {
        verifiedModelId = candidate.modelId;
        break;
      }
      lastStatus = res.status;
    }

    if (!verifiedModelId) {
      return {
        ok: false,
        message: `Gemini models discovered (${models.length}), but generateContent returned HTTP ${lastStatus || 404}.`,
      };
    }

    const updatedModels = models.map((m) => ({
      ...m,
      recommended: m.modelId === verifiedModelId,
    }));

    return {
      ok: true,
      message: `Connected! Found ${updatedModels.length} models. Verified & recommended: ${verifiedModelId}.`,
      models: updatedModels,
      recommendedModelId: verifiedModelId,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gemini connection failed.',
    };
  }
}
