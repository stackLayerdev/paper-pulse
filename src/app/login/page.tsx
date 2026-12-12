'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Compass, Loader2, ShieldCheck } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function LoginPage() {
  const router = useRouter();
  const { user, profile, settings, loading, error, signInWithGoogle } = useAuth();
  const [submitting, setSubmitting] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && user && profile && settings) {
      const needsOnboarding =
        !settings.gemini.connected &&
        !profile.onboardingCompleted &&
        !profile.onboardingDismissed;
      router.replace(needsOnboarding ? '/app/onboarding' : '/app');
    }
  }, [loading, user, profile, settings, router]);

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setSubmitting(true);
    try {
      const doc = await signInWithGoogle();
      if (doc) {
        const needsOnboarding =
          !doc.settings.gemini.connected &&
          !doc.profile.onboardingCompleted &&
          !doc.profile.onboardingDismissed;
        router.replace(needsOnboarding ? '/app/onboarding' : '/app');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to {siteConfig.name}
        </Link>

        <Card className="p-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-[var(--primary)] text-[var(--on-primary)]">
              <Compass className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-[-0.02em]">
                Sign in to {siteConfig.name}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Your daily AI research lab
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
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  Signing in…
                </>
              ) : (
                'Continue with Google'
              )}
            </Button>

            {(localError || error) && (
              <div
                role="alert"
                className="rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]"
              >
                {localError || error}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-muted)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.5} />
            <p>
              Login uses basic Google profile and email scopes only. Google Drive export uses a
              separate explicit OAuth connection with <code className="font-mono">drive.file</code>{' '}
              permission.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
