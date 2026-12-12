import { extractText } from 'unpdf';
import type { CanonicalPaperLinks } from './links';

export interface ReadPaperResult {
  readDepth: 'fulltext' | 'abstract-only';
  text: string;
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function readPaperContent(params: {
  links: CanonicalPaperLinks;
  abstract: string;
  maxChars?: number;
}): Promise<ReadPaperResult> {
  const maxChars = params.maxChars ?? 18_000;

  // 1. Try arxiv.org/html/{id}
  try {
    const res = await fetch(params.links.html, {
      headers: { 'User-Agent': 'PaperPilot/1.0 (https://paperpilot.app)' },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const html = await res.text();
      const text = stripHtmlToText(html);
      if (text.length > 500) {
        return { readDepth: 'fulltext', text: text.slice(0, maxChars) };
      }
    }
  } catch {
    // fall through to PDF
  }

  // 2. Try PDF text extraction via unpdf
  try {
    const res = await fetch(params.links.pdf, {
      headers: { 'User-Agent': 'PaperPilot/1.0 (https://paperpilot.app)' },
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      const extracted = await extractText(buf, { mergePages: true });
      const text = (Array.isArray(extracted.text) ? extracted.text.join(' ') : extracted.text)
        .replace(/\s+/g, ' ')
        .trim();
      if (text.length > 500) {
        return { readDepth: 'fulltext', text: text.slice(0, maxChars) };
      }
    }
  } catch {
    // fall through to abstract
  }

  // 3. Honest fallback to abstract-only
  return {
    readDepth: 'abstract-only',
    text: params.abstract,
  };
}
