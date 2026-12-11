import type { Metadata } from 'next';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';

export const metadata: Metadata = {
  title: 'Terms of Service',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="mt-2 text-xs text-[var(--text-muted)]">Effective Date: December 2026</p>

        <div className="prose-paper mt-8">
          <h2>1. Acceptable Use</h2>
          <p>
            PaperPulse provides AI-assisted academic literature discovery and report synthesis. You
            agree not to misuse the platform, attempt cross-user data access, bypass rate limits, or
            circumvent academic publisher access controls.
          </p>
          <h2>2. Research Accuracy</h2>
          <p>
            Research reports synthesize metadata and abstracts from third-party academic APIs
            (OpenAlex, Semantic Scholar, Crossref, arXiv). Always verify citations against the
            linked primary sources before formal publication.
          </p>
          <h2>3. Feature Availability</h2>
          <p>
            Capabilities are governed by release version flags. Features marked Planned or Coming
            Soon are not yet active in Version 1.0.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
