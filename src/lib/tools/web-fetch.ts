import { z } from 'zod';
import { Type } from '@google/genai';
import type { AgentTool } from '@/lib/agents/registry';

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
];

export function isSafePublicUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!hostname || BLOCKED_HOST_PATTERNS.some((re) => re.test(hostname))) {
    return false;
  }
  return true;
}

const inputSchema = z.object({
  url: z.string().url(),
});

export const webFetchTool: AgentTool<z.infer<typeof inputSchema>, { url: string; content: string }> = {
  name: 'web_fetch',
  description: 'Safely fetch public HTTP/HTTPS text content (SSRF-protected, size & time limited).',
  inputSchema,
  geminiParameters: {
    type: Type.OBJECT,
    properties: {
      url: { type: Type.STRING, description: 'Public http/https URL to fetch' },
    },
    required: ['url'],
  },
  async execute(input) {
    if (!isSafePublicUrl(input.url)) {
      throw new Error('Blocked unsafe or private/loopback URL.');
    }
    const res = await fetch(input.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'PaperPilot/1.0 (https://paperpilot.app)' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${input.url}`);
    }
    const text = await res.text();
    return {
      url: input.url,
      content: text.slice(0, 50_000),
    };
  },
};
