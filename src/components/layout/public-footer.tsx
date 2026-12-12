import Link from 'next/link';
import { Compass, Github, Mail, MessageCircle, Youtube } from 'lucide-react';
import { siteConfig } from '@/config/site';

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface-1)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-[-0.02em]">
              <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--primary)] text-[var(--on-primary)]">
                <Compass className="h-3.5 w-3.5" strokeWidth={1.75} />
              </span>
              <span>{siteConfig.name}</span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
              {siteConfig.description}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text)]">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <Link href="/#how-it-works" className="hover:text-[var(--text)]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-[var(--text)]">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/api-docs" className="hover:text-[var(--text)]">
                  API Reference
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text)]">
              Legal &amp; Security
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <Link href="/privacy" className="hover:text-[var(--text)]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[var(--text)]">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-[var(--text)]">
                  Security Architecture
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text)]">
              Community
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <a
                  href={siteConfig.links.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text)]"
                >
                  <Youtube className="h-3.5 w-3.5 text-[var(--danger)]" strokeWidth={1.5} />
                  YouTube
                </a>
              </li>
              <li>
                <a
                  href={siteConfig.links.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text)]"
                >
                  <Github className="h-3.5 w-3.5" strokeWidth={1.5} />
                  GitHub
                </a>
              </li>
              <li>
                <a
                  href={siteConfig.links.discord}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text)]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[var(--primary)]" strokeWidth={1.5} />
                  Discord
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${siteConfig.links.supportEmail}`}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text)]"
                >
                  <Mail className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} />
                  {siteConfig.links.supportEmail}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-faint)] sm:flex-row">
          <p>© {new Date().getFullYear()} {siteConfig.name}. MIT License.</p>
          <p>Research lab at night — Built for serious readers.</p>
        </div>
      </div>
    </footer>
  );
}
