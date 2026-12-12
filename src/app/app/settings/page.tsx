'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, HardDrive, KeyRound, Palette, Settings, Tag, User } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { UserDoc } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { AsyncErrorState, Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GeminiSettingsTab } from '@/components/features/settings/gemini-tab';
import { DriveSettingsTab } from '@/components/features/settings/drive-tab';
import { TopicsSettingsTab } from '@/components/features/settings/topics-tab';
import { ScheduleSettingsTab } from '@/components/features/settings/schedule-tab';
import { AppearanceSettingsTab } from '@/components/features/settings/appearance-tab';
import { AccountSettingsTab } from '@/components/features/settings/account-tab';

const VALID_TABS = ['gemini', 'drive', 'topics', 'schedule', 'appearance', 'account'] as const;
type SettingsTabKey = (typeof VALID_TABS)[number];

export default function SettingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, getIdToken } = useAuth();
  const queryClient = useQueryClient();

  const rawTab = searchParams.get('tab');
  const activeTab: SettingsTabKey = VALID_TABS.includes(rawTab as SettingsTabKey)
    ? (rawTab as SettingsTabKey)
    : 'gemini';

  const settingsQuery = useQuery({
    queryKey: ['user-settings', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<UserDoc>('/api/settings', getIdToken),
  });

  const handleTabChange = (next: string) => {
    router.replace(`/app/settings?tab=${next}`, { scroll: false });
  };

  const handleSettingsConfirmed = (doc: UserDoc) => {
    queryClient.setQueryData(['user-settings', user?.uid], doc);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-2.5">
        <Settings className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.5} />
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Settings</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Persisted in Firestore. Changes survive reloads and apply to scheduled runs.
          </p>
        </div>
      </div>

      {settingsQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : settingsQuery.isError || !settingsQuery.data ? (
        <AsyncErrorState
          title="Could not load settings"
          message={
            settingsQuery.error instanceof Error
              ? settingsQuery.error.message
              : 'Unable to fetch your settings from Firestore.'
          }
          onRetry={() => settingsQuery.refetch()}
        />
      ) : (
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="gemini">
              <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
              Gemini
            </TabsTrigger>
            <TabsTrigger value="drive">
              <HardDrive className="h-3.5 w-3.5" strokeWidth={1.5} />
              Google Drive
            </TabsTrigger>
            <TabsTrigger value="topics">
              <Tag className="h-3.5 w-3.5" strokeWidth={1.5} />
              Research Topics
            </TabsTrigger>
            <TabsTrigger value="schedule">
              <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
              Schedule
            </TabsTrigger>
            <TabsTrigger value="appearance">
              <Palette className="h-3.5 w-3.5" strokeWidth={1.5} />
              Appearance
            </TabsTrigger>
            <TabsTrigger value="account">
              <User className="h-3.5 w-3.5" strokeWidth={1.5} />
              Account &amp; Data
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gemini">
            <GeminiSettingsTab
              settings={settingsQuery.data.settings}
              onSettingsConfirmed={handleSettingsConfirmed}
            />
          </TabsContent>
          <TabsContent value="drive">
            <DriveSettingsTab
              settings={settingsQuery.data.settings}
              onSettingsConfirmed={handleSettingsConfirmed}
            />
          </TabsContent>
          <TabsContent value="topics">
            <TopicsSettingsTab
              settings={settingsQuery.data.settings}
              onSettingsConfirmed={handleSettingsConfirmed}
            />
          </TabsContent>
          <TabsContent value="schedule">
            <ScheduleSettingsTab
              settings={settingsQuery.data.settings}
              onSettingsConfirmed={handleSettingsConfirmed}
            />
          </TabsContent>
          <TabsContent value="appearance">
            <AppearanceSettingsTab
              settings={settingsQuery.data.settings}
              onSettingsConfirmed={handleSettingsConfirmed}
            />
          </TabsContent>
          <TabsContent value="account">
            <AccountSettingsTab
              profile={settingsQuery.data.profile}
              onSettingsConfirmed={handleSettingsConfirmed}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
