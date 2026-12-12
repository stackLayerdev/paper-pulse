import { buildCanonicalArxivLinks, normalizeArxivId, type CanonicalPaperLinks } from './links';

export interface FetchedPaper {
  arxivId: string;
  title: string;
  authors: string[];
  abstract: string;
  categories: string[];
  publishedAt: string;
  links: CanonicalPaperLinks;
  hfUpvotes?: number;
}

let lastArxivRequestAt = 0;

async function respectArxivRateLimit() {
  const now = Date.now();
  const elapsed = now - lastArxivRequestAt;
  if (lastArxivRequestAt > 0 && elapsed < 3000) {
    await new Promise((resolve) => setTimeout(resolve, 3000 - elapsed));
  }
  lastArxivRequestAt = Date.now();
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeXmlEntities(match[1]) : '';
}

export function parseArxivAtomXml(xml: string): FetchedPaper[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
  const papers: FetchedPaper[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    const rawId = extractTag(entry, 'id');
    const arxivId = normalizeArxivId(rawId);
    if (!arxivId || seen.has(arxivId)) continue;
    seen.add(arxivId);

    const title = extractTag(entry, 'title');
    const abstract = extractTag(entry, 'summary');
    const publishedAt = extractTag(entry, 'published');

    const authorMatches = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/gi)];
    const authors = authorMatches.map((m) => decodeXmlEntities(m[1])).filter(Boolean);

    const categoryMatches = [...entry.matchAll(/<category[^>]*term="([^"]+)"/gi)];
    const categories = categoryMatches.map((m) => m[1]).filter(Boolean);

    papers.push({
      arxivId,
      title,
      authors,
      abstract,
      categories,
      publishedAt,
      links: buildCanonicalArxivLinks(arxivId),
    });
  }

  return papers;
}

export async function fetchArxivPapers(options: {
  categories: string[];
  maxResults: number;
}): Promise<FetchedPaper[]> {
  const cats = options.categories.length > 0 ? options.categories : ['cs.AI', 'cs.LG', 'cs.CL'];
  const searchQuery = cats.map((c) => `cat:${c}`).join(' OR ');
  const maxResults = Math.min(Math.max(options.maxResults, 1), 200);

  const baseUrl =
    process.env.ARXIV_API_BASE_URL?.trim() || 'https://export.arxiv.org/api/query';
  const url = new URL(baseUrl);
  url.searchParams.set('search_query', searchQuery);
  url.searchParams.set('sortBy', 'submittedDate');
  url.searchParams.set('sortOrder', 'descending');
  url.searchParams.set('max_results', String(maxResults));

  if (!process.env.ARXIV_API_BASE_URL) {
    await respectArxivRateLimit();
  }

  const res = await fetch(url.toString(), {
    headers: {
      'User-Agent': 'PaperPilot/1.0 (https://paperpilot.app; research-digest-agent)',
    },
  });

  if (!res.ok) {
    throw new Error(`arXiv API returned HTTP ${res.status}: ${res.statusText}`);
  }

  const xml = await res.text();
  return parseArxivAtomXml(xml);
}
