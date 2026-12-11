import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  Hash,
  KeyRound,
  Lock,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { AutoAuthRedirect } from '@/components/providers/auto-auth-redirect';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

const CAPABILITIES = [
  {
    icon: Hash,
    title: 'Hashtag Agent Activation',
    description:
      'Type #research or select any registered agent from the directory to route your prompt through a unified agent runtime.',
    badge: 'Available' as const,
  },
  {
    icon: Search,
    title: 'Academic Literature Discovery',
    description:
      'Queries OpenAlex, Semantic Scholar, Crossref, and arXiv, deduplicates results, and ranks foundational and recent papers.',
    badge: 'Available' as const,
  },
  {
    icon: FileText,
    title: 'Structured Reports & PDF Export',
    description:
      'Generates citation-backed reports with verified DOIs and source URLs, viewable in-app and downloadable as PDF.',
    badge: 'Available' as const,
  },
  {
    icon: Lock,
    title: 'Complete User Data Isolation',
    description:
      'Every chat, document, and task is scoped to your authenticated Firebase UID with strict Firestore and Storage rules.',
    badge: 'Available' as const,
  },
  {
    icon: KeyRound,
    title: 'Session-Only API Keys',
    description:
      'Bring your own OpenAI, Anthropic, or Gemini key in memory for the active browser session — never saved to servers or logs.',
    badge: 'Available' as const,
  },
  {
    icon: Workflow,
    title: 'Conversational Agent Builder',
    description:
      'Describe custom agents in natural language and let the Builder configure, validate, and publish them on the same runtime.',
    badge: 'Coming Soon' as const,
  },
];

const FAQS = [
  {
    q: 'How does the Research Agent select papers?',
    a: 'It queries legitimate academic indexes (OpenAlex, Semantic Scholar, Crossref, arXiv), deduplicates by DOI and normalized title, and ranks candidates using keyword relevance, citation impact, venue quality, and recency — balancing foundational and recent works.',
  },
  {
    q: 'Are my third-party AI API keys stored on your servers?',
    a: 'No. User-provided API keys are held strictly in browser memory for your current session. They are never written to Firestore, Storage, environment variables, or server logs.',
  },
  {
    q: 'Can other users see my chats or generated research reports?',
    a: 'No. All chats, messages, documents, and tasks are stored under user-scoped Firebase paths and enforced by both Firestore/Storage Security Rules and server-side Firebase Admin ownership checks.',
  },
  {
    q: 'When will the public Agent Builder be available?',
    a: 'The unified Agent Builder architecture already powers platform agents in v1.0 (restricted to administrators) and is scheduled to unlock for all users in Version 2.0.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <AutoAuthRedirect />
      {/* Announcement Banner */}
      <div className="border-b border-indigo-500/20 bg-gradient-to-r from-indigo-950/80 via-[var(--bg-secondary)] to-violet-950/80 px-4 py-2 text-center text-xs text-indigo-200">
        <span>
          PaperPulse v1.0 is live · Built by{' '}
          <a
            href="https://stacklayer-dev.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline underline-offset-2 hover:text-white"
          >
            StackLayerDev
          </a>{' '}
          · Watch demos on{' '}
          <a
            href="https://www.youtube.com/@StackLayerDev"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline underline-offset-2 hover:text-white"
          >
            YouTube @StackLayerDev
          </a>
        </span>
      </div>
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)] py-20 sm:py-28">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_60%)]"
          />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="accent" className="mb-5">
                <Sparkles className="h-3 w-3" />
                Release v1.0 — Multi-Agent Research Workspace
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-6xl">
                One Workspace. Multiple AI Agents. Unlimited Possibilities.
              </h1>
              <p className="mt-6 text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                Research, analyze, create, and automate with intelligent AI agents — all from one
                powerful conversation workspace.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/login">
                  <Button size="lg" variant="primary">
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="#agents">
                  <Button size="lg" variant="outline">
                    Explore Agents
                  </Button>
                </Link>
              </div>
            </div>

            {/* Dashboard Preview with 3D depth */}
            <div className="perspective-3d mx-auto mt-14 max-w-5xl">
              <div className="card-3d rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-2 shadow-2xl shadow-indigo-950/30">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                  <span className="ml-2 text-xs text-[var(--text-muted)]">
                    PaperPulse Workspace — #research
                  </span>
                </div>
                <Badge variant="success">Live Runtime</Badge>
              </div>
              <div className="grid gap-0 md:grid-cols-[220px_1fr]">
                <div className="hidden border-r border-[var(--border-subtle)] p-4 md:block">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Conversations
                  </p>
                  <div className="mt-3 space-y-2">
                    <div className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                      RAG Architecture Survey
                    </div>
                    <div className="rounded-lg px-3 py-2 text-xs text-[var(--text-secondary)]">
                      Transformer Efficiency
                    </div>
                    <div className="rounded-lg px-3 py-2 text-xs text-[var(--text-secondary)]">
                      Long-Context Attention
                    </div>
                  </div>
                </div>
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex justify-end">
                    <div className="max-w-lg rounded-2xl rounded-br-sm bg-[var(--accent)] px-4 py-2.5 text-sm text-white">
                      <span className="font-semibold text-indigo-100">#research</span> Find the
                      major papers about retrieval-augmented generation and summarize key
                      developments.
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-indigo-400">
                        Research Agent · Verified Sources
                      </span>
                      <span className="text-[11px] text-emerald-400">8 papers selected</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      Analyzed 8 peer-reviewed &amp; preprint works across OpenAlex, Semantic Scholar,
                      and arXiv (Lewis et al. 2020, Guu et al. 2020, Izacard &amp; Grave 2021,
                      Asai et al. 2023).
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                      <div className="flex items-center gap-2.5">
                        <FileText className="h-4 w-4 text-indigo-400" />
                        <div>
                          <p className="text-xs font-medium text-[var(--text-primary)]">
                            Research Report — Retrieval-Augmented Generation
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            8 verified references · Markdown &amp; PDF ready
                          </p>
                        </div>
                      </div>
                      <span className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-indigo-300">
                        Open Document
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              </div>
            </div>
          </div>
        </section>

        {/* 1. Platform Overview & 3. Capabilities */}
        <section id="features" className="py-20 border-b border-[var(--border-subtle)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <Badge variant="outline">Platform Capabilities</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Built for Real Research &amp; Multi-Agent Workflows
              </h2>
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                Every agent in PaperPulse runs on a single configurable schema, skill registry, and
                permission model — never hardcoded one-offs.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <Card key={cap.title} className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-indigo-400">
                          <Icon className="h-5 w-5" />
                        </span>
                        <Badge variant={cap.badge === 'Available' ? 'success' : 'warning'}>
                          {cap.badge}
                        </Badge>
                      </div>
                      <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                        {cap.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {cap.description}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. How It Works */}
        <section id="how-it-works" className="py-20 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
              <Badge variant="outline">How It Works</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                From Prompt to Verified Report in Four Steps
              </h2>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  title: 'Sign In & Onboard',
                  desc: 'Authenticate securely with Google via Firebase Auth and set your research interests.',
                },
                {
                  step: '02',
                  title: 'Activate via Hashtag',
                  desc: 'Start a chat and type #research (or pick an agent from the directory).',
                },
                {
                  step: '03',
                  title: 'Discover & Rank Papers',
                  desc: 'The runtime queries academic APIs, deduplicates works, and ranks key contributions.',
                },
                {
                  step: '04',
                  title: 'Inspect & Export PDF',
                  desc: 'Read the structured report in the built-in viewer, verify DOIs, and download PDF.',
                },
              ].map((item) => (
                <Card key={item.step}>
                  <span className="text-xs font-mono font-semibold text-indigo-400">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">{item.desc}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Research Agent Showcase & 5. Automation Overview */}
        <section id="agents" className="py-20 border-b border-[var(--border-subtle)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-2">
            <Card className="p-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-indigo-400">
                    <BookOpen className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">Research Agent (#research)</h3>
                    <p className="text-xs text-[var(--text-muted)]">System Agent · Unified Runtime</p>
                  </div>
                </div>
                <Badge variant="success">Available</Badge>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                Designed to surface the most impactful papers rather than dumping raw search
                results. Balances foundational citations with recent breakthroughs and clearly marks
                whether analysis comes from full text or abstracts.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-[var(--text-secondary)]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  OpenAlex, Semantic Scholar, Crossref &amp; arXiv adapters
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  Verified DOIs and direct publisher/preprint links
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  Private Markdown &amp; PDF report saved to your library
                </li>
              </ul>
            </Card>

            <Card className="p-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                    <Bot className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">Custom Agents &amp; Automations</h3>
                    <p className="text-xs text-[var(--text-muted)]">Conversational Builder &amp; Triggers</p>
                  </div>
                </div>
                <Badge variant="warning">Planned (v2.0)</Badge>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                In Version 2.0, users will create, test, and publish custom agents through a
                conversational Builder and attach scheduled or webhook triggers on durable
                background workers.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-[var(--text-secondary)]">
                <li className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                  Natural-language Agent Builder (Admin-only in v1.0)
                </li>
                <li className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                  Scheduled weekly literature digests (Planned)
                </li>
                <li className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                  Optional explicit-consent Google Drive export (v1.1)
                </li>
              </ul>
            </Card>
          </div>
        </section>

        {/* 6. Security & Privacy + 8. API Documentation Preview */}
        <section className="py-20 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-2">
            <Card className="p-7">
              <ShieldCheck className="h-8 w-8 text-emerald-400" />
              <h3 className="mt-4 text-xl font-semibold">Security &amp; Privacy by Design</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Multi-tenant data isolation is enforced at every layer: Firebase Security Rules,
                Firebase Storage path rules, and server-side Firebase Admin token verification.
                User-supplied AI API keys remain strictly in browser memory for the active session.
              </p>
              <div className="mt-5">
                <Link href="/security">
                  <Button variant="secondary" size="sm">
                    Read Security Architecture
                  </Button>
                </Link>
              </div>
            </Card>

            <Card className="p-7">
              <Code2 className="h-8 w-8 text-indigo-400" />
              <h3 className="mt-4 text-xl font-semibold">Documented REST API</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Explore authenticated endpoints for chats, messages, agent discovery, research
                tasks, and private documents — complete with request/response schemas and OpenAPI
                specification.
              </p>
              <div className="mt-5">
                <Link href="/api-docs">
                  <Button variant="secondary" size="sm">
                    View API Documentation
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </section>

        {/* 9. FAQ & 10. Roadmap */}
        <section id="about" className="py-20 border-b border-[var(--border-subtle)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-12 lg:grid-cols-2">
            <div>
              <Badge variant="outline">FAQ</Badge>
              <h2 className="mt-3 text-2xl font-bold tracking-tight">Frequently Asked Questions</h2>
              <div className="mt-6 space-y-4">
                {FAQS.map((faq) => (
                  <Card key={faq.q} className="p-4">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{faq.q}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {faq.a}
                    </p>
                  </Card>
                ))}
              </div>
            </div>

            <div>
              <Badge variant="outline">Roadmap</Badge>
              <h2 className="mt-3 text-2xl font-bold tracking-tight">Release Roadmap</h2>
              <div className="mt-6 space-y-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Version 1.0 — Public Launch</h3>
                    <Badge variant="success">Available</Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    Google Auth, onboarding, chat workspace, #research agent, academic API
                    adapters, document viewer, PDF export, and session-only API keys.
                  </p>
                </Card>
                <Card className="p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Version 1.1 — Productivity Expansion</h3>
                    <Badge variant="warning">Coming Soon</Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    Additional system agents, enhanced citation comparison, and explicit-consent
                    Google Drive export.
                  </p>
                </Card>
                <Card className="p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Version 2.0 — Public Agent Builder</h3>
                    <Badge variant="default">Planned</Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    Unlock conversational Agent Builder for all users, custom agent publishing, and
                    scheduled background workflows.
                  </p>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Getting Started CTA */}
        <section className="py-20">
          <div className="mx-auto max-w-3xl px-4 text-center">
            <MessageSquare className="mx-auto h-9 w-9 text-indigo-400" />
            <h2 className="mt-4 text-3xl font-bold tracking-tight">
              Start Your First Research Session
            </h2>
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              Sign in with Google, complete quick onboarding, and run your first #research query in
              under a minute.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/login">
                <Button size="lg" variant="primary">
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
