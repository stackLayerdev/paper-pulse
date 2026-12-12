import type { Metadata } from 'next';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Terms of Service',
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-[-0.02em]">Terms of Service</h1>
        <p className="mt-2 text-xs text-[var(--text-muted)]">Effective Date: December 2026</p>

        <div className="prose-report mt-8">
          <h2>1. Bring Your Own Gemini API Key</h2>
          <p>
            {siteConfig.name} executes research analysis and chat using your own Google Gemini API
            key. You are responsible for any usage charges or quota limits on your Google AI Studio
            account.
          </p>

          <h2>2. Research Metadata &amp; Citations</h2>
          <p>
            Collected paper metadata, links, and full text come from public sources (arXiv and
            Hugging Face Daily Papers). Reports explicitly mark whether each paper was read from
            full text or abstract-only. Always verify primary paper links before formal citation.
          </p>

          <h2>3. Acceptable Use</h2>
          <p>
            You agree not to abuse rate limits, attempt unauthorized access to other users&apos;
            workspaces, or use automated tools to circumvent external source rate limits.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
