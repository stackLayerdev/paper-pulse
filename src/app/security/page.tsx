import type { Metadata } from 'next';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';

export const metadata: Metadata = {
  title: 'Security Architecture',
};

export default function SecurityPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-[-0.02em]">Security Architecture</h1>
        <p className="mt-2 text-xs text-[var(--text-muted)]">PaperPilot Security Controls</p>

        <div className="prose-report mt-8">
          <h2>1. Multi-Tenant Isolation</h2>
          <p>
            All user data lives under <code>users/{'{uid}'}/...</code> in Cloud Firestore. Security
            Rules enforce <code>request.auth.uid == uid</code> on user-owned documents and deny
            client access to <code>users/{'{uid}'}/secrets/**</code> unconditionally.
          </p>

          <h2>2. Server-Side Token Verification</h2>
          <p>
            Every authenticated API route verifies the caller&apos;s Firebase ID token via Firebase
            Admin SDK (<code>requireUser()</code>) and derives ownership strictly from the verified
            token UID.
          </p>

          <h2>3. Secrets Encryption &amp; Untrusted Paper Handling</h2>
          <p>
            API keys and OAuth refresh tokens are encrypted with AES-256-GCM using a server-only
            32-byte key and bound with user/purpose AAD. Agent tools never access raw secrets, and
            external paper text is treated as untrusted input with Zod-validated tool arguments.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
