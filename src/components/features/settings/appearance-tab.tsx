'use client';

import * as React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { ThemePreference, UserDoc, UserSettings } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useTheme } from '@/components/providers/theme-provider';
import { useToast } from '@/components/ui/toast';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'dark', label: 'Dark (Lab at Night)', desc: 'Default calm dark workspace', icon: Moon },
  { id: 'light', label: 'Light', desc: 'High-contrast daylight reading', icon: Sun },
  { id: 'system', label: 'System', desc: 'Match your OS color preference', icon: Monitor },
];

export function AppearanceSettingsTab({
  settings,
  onSettingsConfirmed,
}: {
  settings: UserSettings;
  onSettingsConfirmed: (doc: UserDoc) => void;
}) {
  const { getIdToken, refreshUserDoc } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [saving, setSaving] = React.useState(false);

  const activeTheme = settings.ui.theme || theme;

  const handleSelect = async (next: ThemePreference) => {
    setTheme(next);
    setSaving(true);
    try {
      await apiFetch<UserDoc>('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({ ui: { theme: next } }),
      });
      const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
      onSettingsConfirmed(confirmed);
      await refreshUserDoc();
      toast({ title: `Theme saved: ${next}`, variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to save theme preference',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Theme &amp; Appearance</CardTitle>
          <CardDescription>
            Persisted per user in Firestore with zero-flash initial hydration.
          </CardDescription>
        </div>
      </CardHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = activeTheme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={saving}
              onClick={() => handleSelect(opt.id)}
              className={`flex flex-col items-start rounded-[12px] border p-4 text-left transition-colors cursor-pointer ${
                selected
                  ? 'border-[var(--primary)] bg-[var(--surface-3)]'
                  : 'border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${selected ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'}`}
                strokeWidth={1.5}
              />
              <span className="mt-3 text-sm font-medium">{opt.label}</span>
              <span className="mt-0.5 text-xs text-[var(--text-muted)]">{opt.desc}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
