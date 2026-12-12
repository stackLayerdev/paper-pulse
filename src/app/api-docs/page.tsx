import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'API Reference',
};

const ENDPOINTS = [
  {
    method: 'GET',
    path: '/api/health',
    auth: 'Public',
    description: 'Returns service health, configuration state, and active feature flags.',
  },
  {
    method: 'POST',
    path: '/api/settings/gemini',
    auth: 'Bearer Firebase ID Token',
    description: 'Validates and encrypts the user Gemini API key with AES-256-GCM (Phase 2).',
  },
  {
    method: 'GET',
    path: '/api/gemini/models',
    auth: 'Bearer Firebase ID Token',
    description: 'Lists live generateContent-capable models for the user key (Phase 2).',
  },
  {
    method: 'POST',
    path: '/api/cron/dispatch',
    auth: 'Bearer CRON_SECRET',
    description: 'Dispatches scheduled daily research digest runs idempotently (Phase 7).',
  },
];

export default function ApiDocsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="accent">OpenAPI 3.1</Badge>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.02em]">
              {siteConfig.name} REST API
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Authenticated endpoints for research settings, runs, artifacts, and scheduling.
            </p>
          </div>
          <Link href="/api/openapi" target="_blank">
            <Button variant="secondary" size="sm">
              Download OpenAPI JSON
            </Button>
          </Link>
        </div>

        <div className="space-y-3">
          {ENDPOINTS.map((ep) => (
            <Card key={ep.path} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Badge variant={ep.method === 'GET' ? 'success' : 'primary'}>
                    {ep.method}
                  </Badge>
                  <code className="font-mono text-sm font-semibold text-[var(--text)]">
                    {ep.path}
                  </code>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{ep.auth}</span>
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">{ep.description}</p>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
