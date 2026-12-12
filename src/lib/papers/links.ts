export interface CanonicalPaperLinks {
  abstract: string;
  pdf: string;
  html: string;
  codeOrData?: string[];
}

export function normalizeArxivId(rawId: string): string {
  return rawId
    .replace(/^https?:\/\/arxiv\.org\/(abs|pdf|html)\//i, '')
    .replace(/\.pdf$/i, '')
    .trim();
}

export function buildCanonicalArxivLinks(
  rawId: string,
  codeOrData: string[] = [],
): CanonicalPaperLinks {
  const id = normalizeArxivId(rawId);
  const safeExtra = codeOrData.filter((url) => /^https?:\/\//i.test(url));
  return {
    abstract: `https://arxiv.org/abs/${id}`,
    pdf: `https://arxiv.org/pdf/${id}`,
    html: `https://arxiv.org/html/${id}`,
    ...(safeExtra.length > 0 ? { codeOrData: safeExtra } : {}),
  };
}

export interface LinkValidationResult {
  url: string;
  ok: boolean;
  status: number;
}

export async function validatePaperLinks(
  urls: string[],
  timeoutMs = 5000,
): Promise<LinkValidationResult[]> {
  const results: LinkValidationResult[] = [];
  for (const url of urls) {
    if (!/^https?:\/\//i.test(url)) {
      results.push({ url, ok: false, status: 0 });
      continue;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(url, {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'PaperPilot/1.0 (https://paperpilot.app)' },
      });
      clearTimeout(timer);
      results.push({ url, ok: res.ok || res.status === 405, status: res.status });
    } catch {
      results.push({ url, ok: false, status: 0 });
    }
  }
  return results;
}
