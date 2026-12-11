import { describe, it, expect } from 'vitest';
import {
  deduplicatePapers,
  extractKeywords,
  rankAndSelectPapers,
  renderReportMarkdown,
  synthesizeResearchReport,
} from '@/lib/research/engine';
import { generateResearchReportPdf } from '@/lib/documents/pdf';
import type { ResearchPaper } from '@/types/domain';

const SAMPLE_PAPERS: ResearchPaper[] = [
  {
    id: 'oa:1',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    authors: ['Patrick Lewis', 'Ethan Perez'],
    year: 2020,
    venue: 'NeurIPS',
    citationCount: 4500,
    doi: '10.5555/rag2020',
    url: 'https://arxiv.org/abs/2005.11401',
    abstract: 'We explore retrieval-augmented generation combining parametric and non-parametric memory.',
    sourceProvider: 'openalex',
    relevanceScore: 0,
    significanceScore: 0,
    combinedScore: 0,
    fullTextAvailable: true,
  },
  {
    id: 's2:1-dup',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks!',
    authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus'],
    year: 2020,
    venue: 'NeurIPS',
    citationCount: 4600,
    doi: '10.5555/rag2020',
    url: 'https://arxiv.org/abs/2005.11401',
    sourceProvider: 'semantic_scholar',
    relevanceScore: 0,
    significanceScore: 0,
    combinedScore: 0,
    fullTextAvailable: false,
  },
  {
    id: 'ax:2',
    title: 'Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection',
    authors: ['Akari Asai', 'Zeqiu Wu'],
    year: 2024,
    venue: 'ICLR',
    citationCount: 420,
    url: 'https://arxiv.org/abs/2310.11511',
    abstract: 'Self-RAG trains a single LM to adaptively retrieve passages on demand.',
    sourceProvider: 'arxiv',
    relevanceScore: 0,
    significanceScore: 0,
    combinedScore: 0,
    fullTextAvailable: true,
  },
];

describe('Research Engine & Document Generation', () => {
  it('extracts meaningful keywords and strips hashtags', () => {
    const kw = extractKeywords('#research Find major papers about retrieval-augmented generation');
    expect(kw).toContain('retrieval-augmented');
    expect(kw).toContain('generation');
    expect(kw).not.toContain('research');
  });

  it('deduplicates papers by DOI and normalized title while merging metadata', () => {
    const deduped = deduplicatePapers(SAMPLE_PAPERS);
    expect(deduped).toHaveLength(2);
    const rag = deduped.find((p) => p.doi === '10.5555/rag2020');
    expect(rag?.citationCount).toBe(4600);
    expect(rag?.authors.length).toBe(3);
  });

  it('ranks and balances foundational and recent papers', () => {
    const deduped = deduplicatePapers(SAMPLE_PAPERS);
    const selected = rankAndSelectPapers(deduped, ['retrieval-augmented', 'generation'], 5);
    expect(selected).toHaveLength(2);
    expect(selected[0]?.combinedScore).toBeGreaterThan(0);
  });

  it('synthesizes a grounded report, renders Markdown, and exports PDF Blob', async () => {
    const deduped = deduplicatePapers(SAMPLE_PAPERS);
    const report = await synthesizeResearchReport({
      query: '#research retrieval-augmented generation',
      keywords: ['retrieval-augmented', 'generation'],
      papers: deduped,
      provider: 'builtin',
      modelId: 'paperpulse-research-synthesizer',
    });
    expect(report.selectedPapers).toHaveLength(2);
    expect(report.references).toHaveLength(2);

    const md = renderReportMarkdown(report);
    expect(md).toContain('## Executive Summary');
    expect(md).toContain('https://arxiv.org/abs/2005.11401');

    const pdfBlob = generateResearchReportPdf(report);
    expect(pdfBlob.size).toBeGreaterThan(1000);
  });
});
