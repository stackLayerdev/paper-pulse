'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/auth-provider';

/**
 * Automatically redirects returning authenticated users (with active Firebase session/cookies)
 * from the public landing page to their dashboard or onboarding.
 */
export function AutoAuthRedirect() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();

  React.useEffect(() => {
    if (!loading && user && profile) {
      router.replace(profile.onboardingCompleted ? '/dashboard' : '/onboarding');
    }
  }, [loading, user, profile, router]);

  return null;
}
