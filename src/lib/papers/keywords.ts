import type { GoogleGenAI } from '@google/genai';

const SYNONYMS: Record<string, string> = {
  llm: 'large language model',
  llms: 'large language model',
  'large language models': 'large language model',
  vlm: 'vision language model',
  vlms: 'vision language model',
  rag: 'retrieval augmented generation',
  rlhf: 'reinforcement learning from human feedback',
  cot: 'chain of thought',
  moe: 'mixture of experts',
  agents: 'ai agent',
  agent: 'ai agent',
  'autonomous agents': 'ai agent',
};

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'using', 'based',
  'paper', 'propose', 'proposed', 'method', 'methods', 'results', 'show', 'shows',
  'approach', 'model', 'models', 'learning', 'data', 'task', 'tasks', 'performance',
  'are', 'our', 'can', 'which', 'their', 'have', 'been', 'more', 'than', 'also',
]);

export function normalizeKeyword(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return SYNONYMS[cleaned] ?? cleaned;
}

export function extractKeywordsLocal(title: string, abstract: string, max = 6): string[] {
  const text = `${title} ${abstract}`.toLowerCase();
  const tokens = text
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));

  const freq = new Map<string, number>();
  for (const token of tokens) {
    const norm = normalizeKeyword(token);
    if (!norm || STOPWORDS.has(norm)) continue;
    freq.set(norm, (freq.get(norm) ?? 0) + 1);
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([kw]) => kw);
}

export async function extractKeywordsBatch(
  ai: GoogleGenAI | null,
  model: string,
  papers: Array<{ arxivId: string; title: string; abstract: string }>,
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  if (papers.length === 0) return result;

  if (ai) {
    try {
      const prompt = [
        'Extract 3 to 7 concise, lowercase, lemmatized research keywords per paper.',
        'Merge synonyms (e.g., "LLM" -> "large language model").',
        'Return JSON ONLY: { "papers": [{ "arxivId": "...", "keywords": ["..."] }] }.',
        'Papers:',
        JSON.stringify(
          papers.map((p) => ({
            arxivId: p.arxivId,
            title: p.title,
            abstract: p.abstract.slice(0, 600),
          })),
        ),
      ].join('\n');

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.1 },
      });
      const text = response.text ?? '';
      const parsed = JSON.parse(text) as {
        papers?: Array<{ arxivId: string; keywords: string[] }>;
      };
      if (Array.isArray(parsed.papers)) {
        for (const item of parsed.papers) {
          const deduped = Array.from(
            new Set((item.keywords ?? []).map(normalizeKeyword).filter(Boolean)),
          ).slice(0, 8);
          if (deduped.length > 0) {
            result.set(item.arxivId, deduped);
          }
        }
      }
    } catch {
      // Fall back to deterministic local extraction below for any missing papers
    }
  }

  for (const p of papers) {
    if (!result.has(p.arxivId)) {
      result.set(p.arxivId, extractKeywordsLocal(p.title, p.abstract));
    }
  }

  return result;
}
