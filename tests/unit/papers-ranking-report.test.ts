import { describe, expect, it } from 'vitest';
import { parseArxivAtomXml } from '@/lib/papers/arxiv';
import { buildCanonicalArxivLinks } from '@/lib/papers/links';
import { extractKeywordsLocal, normalizeKeyword } from '@/lib/papers/keywords';
import { rankPapers } from '@/lib/papers/ranking';
import { composeDigestMarkdown } from '@/lib/reports/composer';
import { validateAgentProfile } from '@/lib/agents/schema';
import { buildAgentProfileDraft } from '@/lib/agents/builder';
import { isSafePublicUrl } from '@/lib/tools/web-fetch';

describe('Papers, Ranking, Report & Agent Schema', () => {
  it('parses arXiv Atom XML, dedupes by ID, and builds canonical links', () => {
    const xml = `
      <feed>
        <entry>
          <id>http://arxiv.org/abs/2501.00001v1</id>
          <title>Test Agent Paper</title>
          <summary>We study LLM agents and tool use.</summary>
          <published>2026-12-12T00:00:00Z</published>
          <author><name>Alice Smith</name></author>
          <category term="cs.AI" />
        </entry>
        <entry>
          <id>http://arxiv.org/abs/2501.00001v1</id>
          <title>Duplicate Entry</title>
          <summary>Duplicate</summary>
        </entry>
      </feed>
    `;
    const papers = parseArxivAtomXml(xml);
    expect(papers).toHaveLength(1);
    expect(papers[0].arxivId).toBe('2501.00001v1');
    expect(papers[0].links).toEqual(buildCanonicalArxivLinks('2501.00001v1'));
  });

  it('normalizes keywords and merges synonyms', () => {
    expect(normalizeKeyword('LLMs')).toBe('large language model');
    expect(normalizeKeyword('RAG')).toBe('retrieval augmented generation');
    const local = extractKeywordsLocal('LLM Agents', 'Autonomous agents with tool use.');
    expect(local.length).toBeGreaterThan(0);
  });

  it('ranks papers with topic weights, excluded keywords, diversity cap, and fewer-than-N', () => {
    const base = {
      authors: ['Author'],
      abstract: 'Abstract',
      categories: ['cs.AI'],
      publishedAt: '2026-12-12',
    };
    const ranked = rankPapers({
      papers: [
        { ...base, arxivId: '1', title: 'P1', links: buildCanonicalArxivLinks('1'), keywords: ['ai agent', 'planning'] },
        { ...base, arxivId: '2', title: 'P2', links: buildCanonicalArxivLinks('2'), keywords: ['ai agent', 'memory'] },
        { ...base, arxivId: '3', title: 'P3', links: buildCanonicalArxivLinks('3'), keywords: ['ai agent', 'tools'] },
        { ...base, arxivId: '4', title: 'P4', links: buildCanonicalArxivLinks('4'), keywords: ['robotics'] },
        { ...base, arxivId: '5', title: 'P5', links: buildCanonicalArxivLinks('5'), keywords: ['crypto'] },
      ],
      topics: [{ keyword: 'ai agent', weight: 5 }, { keyword: 'robotics', weight: 2 }],
      excludedKeywords: ['crypto'],
      papersToRead: 3,
    });

    const excluded = ranked.find((p) => p.arxivId === '5');
    expect(excluded?.score).toBe(-Infinity);
    expect(excluded?.selected).toBe(false);

    const selected = ranked.filter((p) => p.selected);
    expect(selected).toHaveLength(3);
    // Diversity cap: max 2 sharing primary keyword 'ai agent' before picking 'robotics'
    expect(selected.map((p) => p.arxivId)).toContain('4');
  });

  it('composes deterministic markdown report with canonical links', () => {
    const paper = {
      arxivId: '2501.12345',
      title: 'Deterministic Agents',
      authors: ['Ada Lovelace'],
      abstract: 'Abstract',
      categories: ['cs.AI'],
      publishedAt: '2026-12-12',
      links: buildCanonicalArxivLinks('2501.12345'),
      keywords: ['ai agent'],
      score: 88.5,
      scoreBreakdown: { topicScore: 50, trendScore: 38.5, hfBonus: 0 },
      selected: true,
      reason: 'Matched: ai agent',
    };
    const md = composeDigestMarkdown({
      date: '2026-12-12',
      agentName: 'Daily Research Digest',
      modelName: 'models/gemini-2.5-flash',
      runId: 'run-1',
      executiveSummary: 'Executive summary.',
      consideredCount: 1,
      selectedEntries: [
        {
          paper,
          readDepth: 'fulltext',
          summary: {
            tldr: 'TLDR',
            problem: 'Prob',
            method: 'Method',
            results: 'Res',
            limitations: 'Lim',
            whyItMatters: 'Why',
            keyTerms: ['ai agent'],
            codeOrDataLinks: [],
          },
        },
      ],
      notSelectedPapers: [],
      topKeywords: [{ keyword: 'ai agent', count: 1 }],
    });
    expect(md).toContain('# Daily Research Digest: 2026-12-12');
    expect(md).toContain('https://arxiv.org/abs/2501.12345');
    expect(md).toContain('`fulltext`');
  });

  it('validates AgentProfile and rejects unknown tools, and blocks SSRF URLs', () => {
    const draft = buildAgentProfileDraft({
      id: 'custom-bot',
      name: 'Custom Bot',
      description: 'Test bot',
      systemPrompt: 'System',
      instructions: 'Step 1',
      tools: ['fetch_new_papers'],
    });
    expect(validateAgentProfile(draft).id).toBe('custom-bot');
    expect(() =>
      validateAgentProfile({ ...draft, tools: ['not_a_real_tool'] }),
    ).toThrow();

    expect(isSafePublicUrl('https://arxiv.org/abs/2501.00001')).toBe(true);
    expect(isSafePublicUrl('http://127.0.0.1:8080/secret')).toBe(false);
    expect(isSafePublicUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
  });
});
