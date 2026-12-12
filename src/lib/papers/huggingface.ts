import { buildCanonicalArxivLinks, normalizeArxivId } from './links';
import type { FetchedPaper } from './arxiv';

interface HfDailyItem {
  paper?: {
    id?: string;
    title?: string;
    summary?: string;
    publishedAt?: string;
    upvotes?: number;
    authors?: Array<{ name?: string }>;
  };
}

export async function fetchHuggingFaceDailyPapers(): Promise<FetchedPaper[]> {
  const url =
    process.env.HF_DAILY_PAPERS_URL?.trim() || 'https://huggingface.co/api/daily_papers';
  const res = await fetch(url, {
    headers: { 'User-Agent': 'PaperPilot/1.0 (https://paperpilot.app)' },
  });
  if (!res.ok) {
    return [];
  }

  const items = (await res.json().catch(() => [])) as HfDailyItem[];
  if (!Array.isArray(items)) return [];

  const papers: FetchedPaper[] = [];
  for (const item of items) {
    const p = item.paper;
    if (!p?.id || !p.title) continue;
    const arxivId = normalizeArxivId(p.id);
    papers.push({
      arxivId,
      title: p.title.trim(),
      authors: (p.authors ?? []).map((a) => a.name || '').filter(Boolean),
      abstract: (p.summary ?? '').trim(),
      categories: ['hf-daily'],
      publishedAt: p.publishedAt || new Date().toISOString(),
      links: buildCanonicalArxivLinks(arxivId),
      hfUpvotes: typeof p.upvotes === 'number' ? p.upvotes : undefined,
    });
  }
  return papers;
}
