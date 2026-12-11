import type { Metadata } from 'next';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';

export const metadata: Metadata = {
  title: 'Privacy Policy',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-xs text-[var(--text-muted)]">Effective Date: December 2026</p>

        <div className="prose-paper mt-8">
          <h2>1. Information We Collect</h2>
          <p>
            When you sign in with Google via Firebase Authentication, we store your user ID,
            display name, email address, and profile avatar URL in your private Firestore user
            document solely to operate your workspace.
          </p>
          <h2>2. Minimal OAuth Scopes</h2>
          <p>
            Google sign-in requests only basic identity scopes. PaperPulse does not request Google
            Drive permissions during login. Any future Google Drive export feature will require
            separate, explicit consent.
          </p>
          <h2>3. Third-Party AI API Keys</h2>
          <p>
            User-provided API keys for OpenAI, Anthropic, or Gemini are held exclusively in
            browser memory for your active session. They are never saved to Firestore, Firebase
            Storage, server environment variables, or server logs.
          </p>
          <h2>4. Data Isolation &amp; Deletion</h2>
          <p>
            Your chats, messages, research tasks, and generated documents are isolated to your
            authenticated UID. You can delete individual chats or documents at any time from your
            dashboard or Settings.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
