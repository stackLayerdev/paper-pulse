'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function LoginPage() {
  const router = useRouter();
  const { user, profile, loading, error, signInWithGoogle } = useAuth();
  const [submitting, setSubmitting] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && user && profile) {
      router.replace(profile.onboardingCompleted ? '/dashboard' : '/onboarding');
    }
  }, [loading, user, profile, router]);

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setSubmitting(true);
    try {
      const p = await signInWithGoogle();
      if (p) {
        router.replace(p.onboardingCompleted ? '/dashboard' : '/onboarding');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-primary)] px-4">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to PaperPulse
        </Link>

        <Card className="p-7">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-lg font-semibold">Sign in to PaperPulse</h1>
              <p className="text-xs text-[var(--text-muted)]">
                Your private multi-agent research workspace
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <Button
              onClick={handleGoogleSignIn}
              disabled={loading || submitting}
              size="lg"
              variant="primary"
              className="w-full"
            >
              {submitting || loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                'Continue with Google'
              )}
            </Button>

            {(localError || error) && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
              >
                {localError || error}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <p>
              Only basic Google profile &amp; email scopes are requested. Your chats, documents, and
              session API keys remain isolated to your account.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
