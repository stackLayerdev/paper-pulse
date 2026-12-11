import Link from 'next/link';
import { Sparkles, Youtube, Globe, Mail, Github } from 'lucide-react';

export function PublicFooter() {
  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'sparknanox100@gmail.com';
  const officialUrl =
    process.env.NEXT_PUBLIC_OFFICIAL_WEBSITE || 'https://stacklayer-dev.vercel.app';
  const youtubeUrl =
    process.env.NEXT_PUBLIC_YOUTUBE_URL || 'https://www.youtube.com/@StackLayerDev';
  const repoUrl = 'https://github.com/stackLayerdev/paper-pulse';

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span>PaperPulse</span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              Built by StackLayerDev. A multi-agent AI workspace for academic literature discovery,
              structured synthesis, and private document management.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
              <li>
                <Link href="/#features" className="hover:text-[var(--text-primary)]">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/#agents" className="hover:text-[var(--text-primary)]">
                  Agents
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-[var(--text-primary)]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/api-docs" className="hover:text-[var(--text-primary)]">
                  API Documentation
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Legal &amp; Security
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
              <li>
                <Link href="/privacy" className="hover:text-[var(--text-primary)]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[var(--text-primary)]">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-[var(--text-primary)]">
                  Security Architecture
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              StackLayerDev &amp; Support
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
              <li>
                <a
                  href={`mailto:${supportEmail}`}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
                >
                  <Mail className="h-3.5 w-3.5 text-indigo-400" />
                  {supportEmail}
                </a>
              </li>
              <li>
                <a
                  href={officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
                >
                  <Globe className="h-3.5 w-3.5 text-indigo-400" />
                  stacklayer-dev.vercel.app
                </a>
              </li>
              <li>
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
                >
                  <Youtube className="h-3.5 w-3.5 text-red-400" />
                  @StackLayerDev
                </a>
              </li>
              <li>
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
                >
                  <Github className="h-3.5 w-3.5" />
                  GitHub Repository
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row">
          <p>© {new Date().getFullYear()} PaperPulse by StackLayerDev. MIT License.</p>
          <p>Release v1.0.0 — Research Agent &amp; Chat Workspace</p>
        </div>
      </div>
    </footer>
  );
}
