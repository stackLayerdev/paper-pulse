import type { Metadata } from 'next';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-[-0.02em]">Privacy Policy</h1>
        <p className="mt-2 text-xs text-[var(--text-muted)]">Effective Date: December 2026</p>

        <div className="prose-report mt-8">
          <h2>1. What We Store</h2>
          <p>
            When you sign in with Google via Firebase Authentication, {siteConfig.name} stores your
            user profile (email, display name, avatar URL, timezone), your non-secret workspace
            settings (research topics, arXiv categories, digest schedule, theme preference), and your
            generated runs, reports (artifacts), and chat conversation history under your private
            Firestore user path (<code>users/{'{uid}'}/...</code>).
          </p>

          <h2>2. Encrypted Credentials (Gemini &amp; Google Drive)</h2>
          <p>
            Your Gemini API key and your Google Drive OAuth refresh token are encrypted at rest on
            the server using AES-256-GCM before being written to{' '}
            <code>users/{'{uid}'}/secrets/...</code>. Firestore Security Rules block all direct
            client reads and writes to <code>secrets/**</code>. Secrets are never returned to the
            browser after saving and are never written to application logs.
          </p>

          <h2>3. Google Drive Scope (Least Privilege)</h2>
          <p>
            Google sign-in requests basic profile and email identity scopes only. Connecting Google
            Drive is an optional, separate OAuth 2.0 flow requesting strictly the{' '}
            <code>https://www.googleapis.com/auth/drive.file</code> scope, which grants access
            only to files and folders created by {siteConfig.name} (such as the{' '}
            <em>PaperPilot Reports</em> folder).
          </p>

          <h2>4. Data Export &amp; Complete Deletion</h2>
          <p>
            You can export all of your stored profile, settings, agents, runs, artifacts, and
            conversations as JSON at any time from <strong>Settings → Account &amp; Data</strong>,
            or permanently delete your entire account and all stored data (including revoking Google
            Drive tokens and purging encrypted secrets).
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
