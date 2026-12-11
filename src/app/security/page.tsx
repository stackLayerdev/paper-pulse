import type { Metadata } from 'next';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';

export const metadata: Metadata = {
  title: 'Security Architecture',
};

export default function SecurityPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Security Architecture</h1>
        <p className="mt-2 text-xs text-[var(--text-muted)]">Version 1.0 Security Controls</p>

        <div className="prose-paper mt-8">
          <h2>1. Multi-Tenant Data Isolation</h2>
          <p>
            All user data resides under <code>users/{'{uid}'}/...</code> in Cloud Firestore and{' '}
            <code>users/{'{uid}'}/documents/...</code> in Firebase Storage. Security Rules enforce
            that <code>request.auth.uid == uid</code> on every read and write.
          </p>
          <h2>2. Server-Side Authorization</h2>
          <p>
            Next.js API routes verify the caller&apos;s Firebase ID token using the Firebase Admin
            SDK and derive ownership exclusively from the verified token UID — never from
            client-supplied user IDs.
          </p>
          <h2>3. Ephemeral API Key Handling</h2>
          <p>
            User-supplied provider API keys live only in React memory. When routed through a
            backend endpoint for providers that disallow browser-direct calls, the key is used
            transiently for that single request and never logged or persisted.
          </p>
          <h2>4. Role-Gated Internal Builder</h2>
          <p>
            In Version 1.0, conversational Agent Builder routes and UI remain disabled for standard
            users and strictly gated by server-side administrator verification.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
