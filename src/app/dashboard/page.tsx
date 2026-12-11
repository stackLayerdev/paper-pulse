'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { ChatWorkspace } from '@/components/workspace/chat-workspace';

export default function DashboardPage() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && profile && !profile.onboardingCompleted) {
      router.replace('/onboarding');
    }
  }, [loading, user, profile, router]);

  if (loading || !user || !profile?.onboardingCompleted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
      </div>
    );
  }

  return <ChatWorkspace />;
}
