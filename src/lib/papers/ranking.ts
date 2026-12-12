import { normalizeKeyword } from './keywords';
import type { TopicRule } from '@/types/domain';
import type { FetchedPaper } from './arxiv';

export interface RankedPaper extends FetchedPaper {
  keywords: string[];
  score: number;
  scoreBreakdown: {
    topicScore: number;
    trendScore: number;
    hfBonus: number;
  };
  selected: boolean;
  reason: string;
}

export function rankPapers(params: {
  papers: Array<FetchedPaper & { keywords: string[] }>;
  topics: TopicRule[];
  excludedKeywords: string[];
  papersToRead: number;
}): RankedPaper[] {
  const { papers, topics, excludedKeywords, papersToRead } = params;
  if (papers.length === 0) return [];

  const excludedSet = new Set(excludedKeywords.map(normalizeKeyword).filter(Boolean));
  const topicWeights = new Map<string, number>();
  for (const t of topics) {
    const norm = normalizeKeyword(t.keyword);
    if (norm) topicWeights.set(norm, Math.min(Math.max(t.weight, 1), 5));
  }

  // 1. Keyword frequency map across all collected papers
  const docFreq = new Map<string, number>();
  for (const p of papers) {
    const unique = new Set(p.keywords.map(normalizeKeyword).filter(Boolean));
    for (const k of unique) {
      docFreq.set(k, (docFreq.get(k) ?? 0) + 1);
    }
  }
  const maxFreq = Math.max(1, ...docFreq.values());

  // 2. Score each paper
  const scored: RankedPaper[] = papers.map((p) => {
    const kws = Array.from(new Set(p.keywords.map(normalizeKeyword).filter(Boolean)));
    const hasExcluded = kws.some((k) => excludedSet.has(k));
    if (hasExcluded) {
      return {
        ...p,
        keywords: kws,
        score: -Infinity,
        scoreBreakdown: { topicScore: 0, trendScore: 0, hfBonus: 0 },
        selected: false,
        reason: 'Excluded by user keyword filter',
      };
    }

    let topicSum = 0;
    let trendSum = 0;
    const matchedTopics: string[] = [];
    let topTrendKw = '';
    let topTrendCount = 0;

    for (const k of kws) {
      const u = (topicWeights.get(k) ?? 0) / 5; // 0..1
      const freq = docFreq.get(k) ?? 0;
      const t = freq / maxFreq; // 0..1
      if (u > 0) matchedTopics.push(k);
      if (freq > topTrendCount) {
        topTrendCount = freq;
        topTrendKw = k;
      }
      topicSum += 0.6 * u;
      trendSum += 0.4 * t;
    }

    const hfBonus = p.hfUpvotes ? Math.min(10, Math.log10(p.hfUpvotes + 1) * 4) : 0;
    const rawScore = (topicSum + trendSum) * 20 + hfBonus;
    const score = Math.min(100, Math.max(0, Math.round(rawScore * 10) / 10));

    const parts: string[] = [];
    if (matchedTopics.length > 0) parts.push(`Matched: ${matchedTopics.slice(0, 3).join(', ')}`);
    if (topTrendKw && topTrendCount > 1) {
      parts.push(`trending today in ${topTrendCount} papers (${topTrendKw})`);
    }
    const reason = parts.length > 0 ? parts.join('; ') : 'General relevance';

    return {
      ...p,
      keywords: kws,
      score,
      scoreBreakdown: {
        topicScore: Math.round(topicSum * 20 * 10) / 10,
        trendScore: Math.round(trendSum * 20 * 10) / 10,
        hfBonus: Math.round(hfBonus * 10) / 10,
      },
      selected: false,
      reason,
    };
  });

  // Sort descending by score (excluded -Infinity at bottom)
  scored.sort((a, b) => b.score - a.score);

  // 3. Select top N with diversity rule: max 2 sharing primary keyword
  const clusterCounts = new Map<string, number>();
  let selectedCount = 0;
  const deferred: RankedPaper[] = [];

  for (const item of scored) {
    if (selectedCount >= papersToRead || item.score === -Infinity) break;
    const primary = item.keywords[0] ?? 'general';
    const count = clusterCounts.get(primary) ?? 0;
    if (count < 2) {
      item.selected = true;
      clusterCounts.set(primary, count + 1);
      selectedCount++;
    } else {
      deferred.push(item);
    }
  }

  // Fill remaining slots if diversity rule left fewer than N
  for (const item of deferred) {
    if (selectedCount >= papersToRead) break;
    item.selected = true;
    selectedCount++;
  }

  for (const item of scored) {
    if (!item.selected && item.score !== -Infinity) {
      item.reason = `Not selected (score ${item.score}; outside top ${papersToRead})`;
    }
  }

  return scored;
}
