import type { ResearchPaper } from '@/types/domain';

function reconstructOpenAlexAbstract(
  invertedIndex?: Record<string, number[]> | null
): string | undefined {
  if (!invertedIndex) return undefined;
  const words: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words.push({ pos, word });
    }
  }
  if (words.length === 0) return undefined;
  words.sort((a, b) => a.pos - b.pos);
  return words.map((w) => w.word).join(' ');
}

export async function searchOpenAlex(
  query: string,
  limit = 12
): Promise<ResearchPaper[]> {
  try {
    const mailto = process.env.OPENALEX_MAILTO || 'research@paperpulse.dev';
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(
      query
    )}&per-page=${limit}&sort=relevance_score:desc&mailto=${encodeURIComponent(mailto)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id: string;
        doi?: string;
        title?: string;
        publication_year?: number;
        cited_by_count?: number;
        primary_location?: {
          landing_page_url?: string;
          pdf_url?: string;
          source?: { display_name?: string };
        };
        authorships?: Array<{ author?: { display_name?: string } }>;
        abstract_inverted_index?: Record<string, number[]>;
      }>;
    };

    return (data.results || [])
      .filter((w) => Boolean(w.title))
      .map((w) => {
        const doiClean = w.doi?.replace(/^https?:\/\/doi\.org\//i, '');
        const urlResolved =
          w.primary_location?.landing_page_url ||
          (doiClean ? `https://doi.org/${doiClean}` : w.id);
        return {
          id: `oa:${w.id.split('/').pop()}`,
          title: w.title!.trim(),
          authors: (w.authorships || [])
            .map((a) => a.author?.display_name)
            .filter((n): n is string => Boolean(n))
            .slice(0, 6),
          year: w.publication_year || new Date().getFullYear(),
          venue: w.primary_location?.source?.display_name || 'OpenAlex Indexed',
          citationCount: w.cited_by_count ?? 0,
          doi: doiClean,
          url: urlResolved,
          pdfUrl: w.primary_location?.pdf_url || undefined,
          abstract: reconstructOpenAlexAbstract(w.abstract_inverted_index),
          sourceProvider: 'openalex' as const,
          relevanceScore: 0,
          significanceScore: 0,
          combinedScore: 0,
          fullTextAvailable: Boolean(w.primary_location?.pdf_url),
        };
      });
  } catch {
    return [];
  }
}

export async function searchSemanticScholar(
  query: string,
  limit = 10
): Promise<ResearchPaper[]> {
  try {
    const fields =
      'paperId,title,authors,year,venue,citationCount,externalIds,url,openAccessPdf,abstract';
    const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(
      query
    )}&limit=${limit}&fields=${fields}`;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (process.env.SEMANTIC_SCHOLAR_API_KEY) {
      headers['x-api-key'] = process.env.SEMANTIC_SCHOLAR_API_KEY;
    }
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{
        paperId: string;
        title?: string;
        authors?: Array<{ name?: string }>;
        year?: number;
        venue?: string;
        citationCount?: number;
        externalIds?: { DOI?: string; ArXiv?: string };
        url?: string;
        openAccessPdf?: { url?: string };
        abstract?: string;
      }>;
    };

    return (data.data || [])
      .filter((p) => Boolean(p.title))
      .map((p) => ({
        id: `s2:${p.paperId}`,
        title: p.title!.trim(),
        authors: (p.authors || [])
          .map((a) => a.name)
          .filter((n): n is string => Boolean(n))
          .slice(0, 6),
        year: p.year || new Date().getFullYear(),
        venue: p.venue || 'Semantic Scholar',
        citationCount: p.citationCount ?? 0,
        doi: p.externalIds?.DOI,
        url:
          p.url ||
          (p.externalIds?.DOI
            ? `https://doi.org/${p.externalIds.DOI}`
            : `https://www.semanticscholar.org/paper/${p.paperId}`),
        pdfUrl: p.openAccessPdf?.url,
        abstract: p.abstract || undefined,
        sourceProvider: 'semantic_scholar' as const,
        relevanceScore: 0,
        significanceScore: 0,
        combinedScore: 0,
        fullTextAvailable: Boolean(p.openAccessPdf?.url),
      }));
  } catch {
    return [];
  }
}

export async function searchCrossref(
  query: string,
  limit = 10
): Promise<ResearchPaper[]> {
  try {
    const url = `https://api.crossref.org/works?query=${encodeURIComponent(
      query
    )}&rows=${limit}&select=DOI,title,author,published,container-title,is-referenced-by-count,URL,abstract`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PaperPulse/1.0 (mailto:research@paperpulse.dev)',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      message?: {
        items?: Array<{
          DOI?: string;
          title?: string[];
          author?: Array<{ given?: string; family?: string }>;
          published?: { 'date-parts'?: number[][] };
          'container-title'?: string[];
          'is-referenced-by-count'?: number;
          URL?: string;
          abstract?: string;
        }>;
      };
    };

    return (data.message?.items || [])
      .filter((item) => Boolean(item.title?.[0]))
      .map((item) => {
        const year = item.published?.['date-parts']?.[0]?.[0] || new Date().getFullYear();
        const cleanAbstract = item.abstract?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return {
          id: `cr:${item.DOI || Math.random().toString(36).slice(2, 10)}`,
          title: item.title![0]!.trim(),
          authors: (item.author || [])
            .map((a) => [a.given, a.family].filter(Boolean).join(' '))
            .filter(Boolean)
            .slice(0, 6),
          year,
          venue: item['container-title']?.[0] || 'Crossref',
          citationCount: item['is-referenced-by-count'] ?? 0,
          doi: item.DOI,
          url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : 'https://crossref.org'),
          abstract: cleanAbstract || undefined,
          sourceProvider: 'crossref' as const,
          relevanceScore: 0,
          significanceScore: 0,
          combinedScore: 0,
          fullTextAvailable: false,
        };
      });
  } catch {
    return [];
  }
}

export async function searchArxiv(
  query: string,
  limit = 8
): Promise<ResearchPaper[]> {
  try {
    const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
      query
    )}&start=0&max_results=${limit}&sortBy=relevance&sortOrder=descending`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const entries = xml.split('<entry>').slice(1);
    const papers: ResearchPaper[] = [];

    for (const entry of entries) {
      const idMatch = entry.match(/<id>([^<]+)<\/id>/);
      const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
      const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
      const publishedMatch = entry.match(/<published>(\d{4})-/);
      const authorMatches = [...entry.matchAll(/<name>([^<]+)<\/name>/g)].map((m) => m[1]!.trim());
      if (!titleMatch?.[1] || !idMatch?.[1]) continue;

      const arxivUrl = idMatch[1].trim();
      const arxivId = arxivUrl.split('/abs/').pop() || arxivUrl;
      papers.push({
        id: `arxiv:${arxivId}`,
        title: titleMatch[1].replace(/\s+/g, ' ').trim(),
        authors: authorMatches.slice(0, 6),
        year: publishedMatch?.[1] ? parseInt(publishedMatch[1], 10) : new Date().getFullYear(),
        venue: 'arXiv Preprint',
        citationCount: 0,
        url: arxivUrl,
        pdfUrl: arxivUrl.replace('/abs/', '/pdf/'),
        abstract: summaryMatch?.[1]?.replace(/\s+/g, ' ').trim(),
        sourceProvider: 'arxiv',
        relevanceScore: 0,
        significanceScore: 0,
        combinedScore: 0,
        fullTextAvailable: true,
      });
    }
    return papers;
  } catch {
    return [];
  }
}
