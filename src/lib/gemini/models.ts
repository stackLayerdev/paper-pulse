import { createGeminiClient } from '@/lib/gemini/client';

export interface GeminiModelInfo {
  name: string;
  displayName: string;
  description: string;
  inputTokenLimit: number;
  outputTokenLimit: number;
  recommended: boolean;
}

interface CacheEntry {
  models: GeminiModelInfo[];
  expiresAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const modelCache = new Map<string, CacheEntry>();

const NON_GENERATIVE_TEXT_PATTERNS = [
  'embedding',
  'aqa',
  'imagen',
  'veo',
  'tts',
  'robotics',
  'computer-use',
];

function scoreModel(name: string): number {
  const id = name.toLowerCase();
  let score = 0;
  if (id.includes('2.5')) score += 60;
  else if (id.includes('2.0')) score += 45;
  else if (id.includes('1.5')) score += 30;
  if (id.includes('flash')) score += 20;
  if (id.includes('pro')) score += 15;
  if (id.includes('lite')) score -= 8;
  if (id.includes('exp') || id.includes('preview') || id.includes('latest')) score -= 12;
  if (/-\d{3}$/.test(id) || /-\d{4}$/.test(id)) score -= 5;
  if (!id.startsWith('gemini-')) score -= 40;
  return score;
}

export function invalidateGeminiModelCache(uid: string): void {
  modelCache.delete(uid);
}

export function clearAllGeminiModelCache(): void {
  modelCache.clear();
}

export async function listGeminiModels(
  apiKey: string,
  options?: { uid?: string; bypassCache?: boolean }
): Promise<GeminiModelInfo[]> {
  if (options?.uid && !options.bypassCache) {
    const cached = modelCache.get(options.uid);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.models;
    }
  }

  const ai = createGeminiClient(apiKey);
  const pager = await ai.models.list({ config: { pageSize: 100 } });

  const rawModels: Array<Omit<GeminiModelInfo, 'recommended'> & { _score: number }> = [];
  for await (const m of pager) {
    const actions = m.supportedActions ?? [];
    if (!actions.includes('generateContent')) continue;
    const shortName = (m.name || '').replace(/^models\//, '');
    if (!shortName) continue;
    const lower = shortName.toLowerCase();
    if (NON_GENERATIVE_TEXT_PATTERNS.some((p) => lower.includes(p))) continue;

    rawModels.push({
      name: shortName,
      displayName: m.displayName || shortName,
      description: m.description || '',
      inputTokenLimit: m.inputTokenLimit ?? 128000,
      outputTokenLimit: m.outputTokenLimit ?? 8192,
      _score: scoreModel(shortName),
    });
  }

  rawModels.sort((a, b) => b._score - a._score);

  const models: GeminiModelInfo[] = rawModels.map((item, idx) => ({
    name: item.name,
    displayName: item.displayName,
    description: item.description,
    inputTokenLimit: item.inputTokenLimit,
    outputTokenLimit: item.outputTokenLimit,
    recommended: idx === 0,
  }));

  if (options?.uid) {
    modelCache.set(options.uid, {
      models,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }

  return models;
}
