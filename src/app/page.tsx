import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2, FileText, Sparkles } from 'lucide-react';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <PublicNavbar />

      <main className="flex-1">
        <section className="border-b border-[var(--border)] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="accent" className="mb-5">
                <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                Daily AI Research Agent
              </Badge>
              <h1 className="text-4xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-5xl">
                Read the papers that matter. Skip the rest.
              </h1>
              <p className="mt-5 text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
                Connect your Gemini API key, pick your research topics, and let PaperPilot collect,
                rank, deeply read, and synthesize today&apos;s top papers into one Drive-ready report.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/login">
                  <Button size="lg" variant="primary">
                    Sign in with Google
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </Button>
                </Link>
                <Link href="#how-it-works">
                  <Button size="lg" variant="secondary">
                    See how it works
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-b border-[var(--border)] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              How it works
            </h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                {
                  icon: Sparkles,
                  title: '1. Collect',
                  desc: 'Pulls newly published arXiv and Hugging Face Daily Papers across your chosen categories.',
                },
                {
                  icon: BookOpen,
                  title: '2. Rank',
                  desc: 'Extracts normalized keywords and scores each paper by your topic weights and daily trend.',
                },
                {
                  icon: FileText,
                  title: '3. Read & Report',
                  desc: 'Deeply reads the top N papers and composes one citation-verified report ready for Google Drive.',
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <Card key={step.title} className="p-6">
                    <Icon className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.5} />
                    <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
                    <p className="mt-2 text-sm text-[var(--text-muted)]">{step.desc}</p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        <section id="features" className="py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <Card className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="highlight">Sample Digest</Badge>
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  Top 5 of 64 papers
                </span>
              </div>
              <h3 className="mt-4 text-xl font-semibold tracking-[-0.02em]">
                Daily Research Digest — Agents, Reasoning &amp; Tool Use
              </h3>
              <ul className="mt-4 space-y-2 text-sm text-[var(--text-muted)]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
                  Every link derived deterministically from source arXiv metadata
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
                  Explicit read-depth badge (full text vs. abstract-only)
                </li>
              </ul>
            </Card>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
