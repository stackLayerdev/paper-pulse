'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Compass } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { UserDoc } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { GeminiSettingsTab } from '@/components/features/settings/gemini-tab';
import { DriveSettingsTab } from '@/components/features/settings/drive-tab';
import { TopicsSettingsTab } from '@/components/features/settings/topics-tab';
import { ScheduleSettingsTab } from '@/components/features/settings/schedule-tab';

export default function AppOnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, getIdToken, refreshUserDoc } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const initialStep = Number(searchParams.get('step') ?? '0');
  const [step, setStep] = React.useState(
    Number.isFinite(initialStep) && initialStep >= 0 && initialStep <= 2 ? initialStep : 0
  );
  const [finishing, setFinishing] = React.useState(false);

  React.useEffect(() => {
    const paramStep = searchParams.get('step');
    if (paramStep !== null) {
      const parsed = Number(paramStep);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 2) {
        setStep(parsed);
      }
    }
  }, [searchParams]);

  const settingsQuery = useQuery({
    queryKey: ['user-settings', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<UserDoc>('/api/settings', getIdToken),
  });

  React.useEffect(() => {
    if (settingsQuery.error) {
      toast({
        title: 'Could not load settings',
        description:
          settingsQuery.error instanceof Error ? settingsQuery.error.message : 'Server unavailable.',
        variant: 'error',
      });
    }
  }, [settingsQuery.error, toast]);

  const handleSettingsConfirmed = (doc: UserDoc) => {
    queryClient.setQueryData(['user-settings', user?.uid], doc);
  };

  const handleSkip = async () => {
    setFinishing(true);
    try {
      await apiFetch('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({ profile: { onboardingDismissed: true } }),
      });
      await refreshUserDoc();
      router.replace('/app');
    } catch {
      router.replace('/app');
    } finally {
      setFinishing(false);
    }
  };

  const handleComplete = async () => {
    setFinishing(true);
    try {
      await apiFetch('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({ profile: { onboardingCompleted: true } }),
      });
      await refreshUserDoc();
      toast({ title: 'Setup complete', variant: 'success' });
      router.replace('/app');
    } catch (err) {
      toast({
        title: 'Could not finish onboarding',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setFinishing(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--primary)] text-[var(--on-primary)]">
            <Compass className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-[-0.02em]">
              PaperPilot Quick Setup
            </h1>
            <p className="text-xs text-[var(--text-muted)]">Step {step + 1} of 3</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" disabled={finishing} onClick={handleSkip}>
          Skip for now
        </Button>
      </div>

      {settingsQuery.isError ? (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
          <p className="text-[var(--text-muted)]">
            {settingsQuery.error instanceof Error ? settingsQuery.error.message : 'Could not load settings.'}
          </p>
          <Button variant="ghost" onClick={() => settingsQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : settingsQuery.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : settingsQuery.data ? (
        <div className="space-y-6">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.02em]">
                  1. Connect your Gemini API key
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  PaperPilot runs research analysis and chat using your own encrypted Gemini key.
                </p>
              </div>
              <GeminiSettingsTab
                settings={settingsQuery.data.settings}
                onSettingsConfirmed={handleSettingsConfirmed}
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.02em]">
                  2. Choose topics &amp; daily schedule
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  Pick the keywords you care about and when your daily digest should run.
                </p>
              </div>
              <TopicsSettingsTab
                settings={settingsQuery.data.settings}
                onSettingsConfirmed={handleSettingsConfirmed}
              />
              <ScheduleSettingsTab
                settings={settingsQuery.data.settings}
                onSettingsConfirmed={handleSettingsConfirmed}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-semibold tracking-[-0.02em]">
                    3. Connect Google Drive (optional)
                  </h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    Export reports directly to a &ldquo;PaperPilot Reports&rdquo; folder in your Drive.
                  </p>
                </div>
                <Badge variant={settingsQuery.data.settings.drive.connected ? 'success' : 'outline'}>
                  {settingsQuery.data.settings.drive.connected ? 'Connected' : 'Optional'}
                </Badge>
              </div>
              <DriveSettingsTab
                settings={settingsQuery.data.settings}
                onSettingsConfirmed={handleSettingsConfirmed}
                returnTo="onboarding"
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="secondary"
              disabled={step === 0 || finishing}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
              Back
            </Button>

            {step < 2 ? (
              <Button variant="primary" onClick={() => setStep((s) => Math.min(2, s + 1))}>
                Continue
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            ) : (
              <Button variant="primary" disabled={finishing} onClick={handleComplete}>
                {finishing ? 'Saving…' : 'Open Dashboard'}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <Skeleton className="h-80 w-full" />
      )}
    </div>
  );
}
