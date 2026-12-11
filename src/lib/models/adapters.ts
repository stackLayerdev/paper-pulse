import type { ProviderId } from '@/types/domain';

export interface ModelInfo {
  provider: ProviderId;
  modelId: string;
  label: string;
  supportsStreaming: boolean;
  contextWindow: number;
  costTier: 'free' | 'low' | 'medium' | 'high';
}

export const SUPPORTED_MODELS: ModelInfo[] = [
  {
    provider: 'builtin',
    modelId: 'paperpulse-research-synthesizer',
    label: 'PaperPulse Academic Synthesizer (Built-in)',
    supportsStreaming: true,
    contextWindow: 32000,
    costTier: 'free',
  },
  {
    provider: 'openai',
    modelId: 'gpt-4o-mini',
    label: 'GPT-4o mini (OpenAI)',
    supportsStreaming: true,
    contextWindow: 128000,
    costTier: 'low',
  },
  {
    provider: 'openai',
    modelId: 'gpt-4o',
    label: 'GPT-4o (OpenAI)',
    supportsStreaming: true,
    contextWindow: 128000,
    costTier: 'high',
  },
  {
    provider: 'anthropic',
    modelId: 'claude-3-5-sonnet-latest',
    label: 'Claude 3.5 Sonnet (Anthropic)',
    supportsStreaming: true,
    contextWindow: 200000,
    costTier: 'medium',
  },
  {
    provider: 'gemini',
    modelId: 'gemini-2.0-flash',
    label: 'Gemini 2.0 Flash (Google)',
    supportsStreaming: true,
    contextWindow: 1000000,
    costTier: 'low',
  },
];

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
    inputTokens?: number;
    outputTokens?: number;
  };
}

function resolveApiKey(provider: ProviderId, ephemeralKey?: string): string | undefined {
  if (ephemeralKey?.trim()) return ephemeralKey.trim();
  if (provider === 'openai') return process.env.OPENAI_API_KEY;
  if (provider === 'anthropic') return process.env.ANTHROPIC_API_KEY;
  if (provider === 'gemini') return process.env.GEMINI_API_KEY;
  return undefined;
}

export async function generateCompletion(
  req: CompletionRequest
): Promise<CompletionResponse> {
  const timeoutMs = req.timeoutMs ?? 25000;
  const apiKey = resolveApiKey(req.provider, req.ephemeralApiKey);

  if (req.provider === 'builtin' || !apiKey) {
    return {
      content: '',
      provider: 'builtin',
      modelId: 'paperpulse-research-synthesizer',
    };
  }

  if (req.provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: req.modelId || 'gpt-4o-mini',
        temperature: req.temperature ?? 0.3,
        max_tokens: req.maxTokens ?? 2200,
        messages: [
          { role: 'system', content: req.systemPrompt },
          { role: 'user', content: req.userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      throw new Error(`OpenAI provider returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    return {
      content: data.choices?.[0]?.message?.content || '',
      provider: 'openai',
      modelId: req.modelId,
      usage: {
        inputTokens: data.usage?.prompt_tokens,
        outputTokens: data.usage?.completion_tokens,
      },
    };
  }

  if (req.provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: req.modelId || 'claude-3-5-sonnet-latest',
        max_tokens: req.maxTokens ?? 2200,
        temperature: req.temperature ?? 0.3,
        system: req.systemPrompt,
        messages: [{ role: 'user', content: req.userPrompt }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      throw new Error(`Anthropic provider returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = data.content?.find((c) => c.type === 'text')?.text || '';
    return {
      content: text,
      provider: 'anthropic',
      modelId: req.modelId,
      usage: {
        inputTokens: data.usage?.input_tokens,
        outputTokens: data.usage?.output_tokens,
      },
    };
  }

  if (req.provider === 'gemini') {
    const model = req.modelId || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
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

  return {
    content: '',
    provider: 'builtin',
    modelId: 'paperpulse-research-synthesizer',
  };
}

export async function testProviderConnection(
  provider: Exclude<ProviderId, 'builtin'>,
  ephemeralApiKey: string
): Promise<{ ok: boolean; message: string }> {
  const key = ephemeralApiKey.trim();
  if (!key) {
    return { ok: false, message: 'API key is empty.' };
  }

  // Catch common provider/key mismatch before making a network call
  if (provider === 'openai' && key.startsWith('AIza')) {
    return {
      ok: false,
      message: 'This looks like a Google Gemini key (AIza...). Select the Google Gemini tab to test it.',
    };
  }
  if (provider === 'openai' && key.startsWith('sk-ant-')) {
    return {
      ok: false,
      message: 'This looks like an Anthropic key (sk-ant-...). Select the Anthropic tab to test it.',
    };
  }
  if (provider === 'gemini' && key.startsWith('sk-')) {
    return {
      ok: false,
      message: 'This looks like an OpenAI/Anthropic key (sk-...). Select the matching provider tab.',
    };
  }

  try {
    const result = await generateCompletion({
      provider,
      modelId:
        provider === 'openai'
          ? 'gpt-4o-mini'
          : provider === 'anthropic'
            ? 'claude-3-5-sonnet-latest'
            : 'gemini-2.0-flash',
      systemPrompt: 'Reply with OK.',
      userPrompt: 'Ping',
      maxTokens: 16,
      ephemeralApiKey: key,
      timeoutMs: 12000,
    });
    return {
      ok: Boolean(result.content),
      message: result.content ? 'Connection verified.' : 'Empty response from provider.',
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : 'Connection failed.';
    if (raw.includes('HTTP 401') || raw.includes('HTTP 403')) {
      return {
        ok: false,
        message: `${raw} — Check that your ${provider.toUpperCase()} API key is valid, active, and has billing/quota enabled.`,
      };
    }
    return {
      ok: false,
      message: raw,
    };
  }
}
