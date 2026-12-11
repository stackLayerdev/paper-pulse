import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'API Documentation',
};

const ENDPOINTS = [
  {
    method: 'GET',
    path: '/api/health',
    auth: 'Public',
    description: 'Returns service health, active release version, and Firebase client config status.',
  },
  {
    method: 'GET',
    path: '/api/agents',
    auth: 'Public',
    description: 'Lists published system agents, hashtags, and registered skill IDs.',
  },
  {
    method: 'POST',
    path: '/api/agents/execute',
    auth: 'Bearer Firebase ID Token',
    description:
      'Executes an agent via the unified runtime (e.g. #research). Supports ephemeral per-request session API keys.',
  },
  {
    method: 'POST',
    path: '/api/providers/test',
    auth: 'Bearer Firebase ID Token',
    description:
      'Tests connectivity for a user-provided OpenAI, Anthropic, or Gemini key without storing or logging it.',
  },
];

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="accent">OpenAPI 3.1</Badge>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">PaperPulse REST API</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Authenticated endpoints for multi-agent execution and discovery. Internal
              admin-only Builder endpoints are excluded from the public reference in v1.0.
            </p>
          </div>
          <Link href="/api/openapi" target="_blank">
            <Button variant="secondary" size="sm">
              Download OpenAPI JSON
            </Button>
          </Link>
        </div>

        <Card className="p-5 space-y-2">
          <h2 className="text-sm font-semibold">Authentication</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Protected routes require a valid Firebase ID token in the{' '}
            <code>Authorization: Bearer &lt;token&gt;</code> header. Never pass API keys in URLs
            or query strings.
          </p>
        </Card>

        <div className="space-y-3">
          {ENDPOINTS.map((ep) => (
            <Card key={ep.path} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Badge variant={ep.method === 'GET' ? 'success' : 'accent'}>
                    {ep.method}
                  </Badge>
                  <code className="text-sm font-semibold text-[var(--text-primary)]">
                    {ep.path}
                  </code>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{ep.auth}</span>
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">{ep.description}</p>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
