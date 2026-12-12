'use client';

import * as React from 'react';
import { Clock, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { computeNextRunAt, formatNextRunLabel } from '@/lib/scheduler/next-run';
import type { UserDoc, UserSettings } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export function ScheduleSettingsTab({
  settings,
  onSettingsConfirmed,
}: {
  settings: UserSettings;
  onSettingsConfirmed: (doc: UserDoc) => void;
}) {
  const { getIdToken, refreshUserDoc } = useAuth();
  const { toast } = useToast();

  const [enabled, setEnabled] = React.useState(settings.digest.enabled);
  const [scheduleTime, setScheduleTime] = React.useState(settings.digest.scheduleTime);
  const [timezone, setTimezone] = React.useState(settings.digest.timezone);
  const [papersToRead, setPapersToRead] = React.useState(settings.digest.papersToRead);
  const [maxPapersConsidered, setMaxPapersConsidered] = React.useState(
    settings.digest.maxPapersConsidered
  );
  const [autoSaveToDrive, setAutoSaveToDrive] = React.useState(settings.digest.autoSaveToDrive);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setEnabled(settings.digest.enabled);
    setScheduleTime(settings.digest.scheduleTime);
    setTimezone(settings.digest.timezone);
    setPapersToRead(settings.digest.papersToRead);
    setMaxPapersConsidered(settings.digest.maxPapersConsidered);
    setAutoSaveToDrive(settings.digest.autoSaveToDrive);
  }, [settings]);

  const timezoneOptions = React.useMemo(() => {
    const browserTz =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        : 'UTC';
    return Array.from(new Set([browserTz, timezone, ...COMMON_TIMEZONES].filter(Boolean)));
  }, [timezone]);

  const nextRunText = React.useMemo(() => {
    try {
      const next = computeNextRunAt(scheduleTime, timezone);
      return formatNextRunLabel(next, timezone);
    } catch {
      return 'Invalid schedule time';
    }
  }, [scheduleTime, timezone]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch<UserDoc>('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({
          digest: {
            enabled,
            scheduleTime,
            timezone,
            papersToRead: Math.min(15, Math.max(1, Number(papersToRead) || 5)),
            maxPapersConsidered: Math.min(200, Math.max(10, Number(maxPapersConsidered) || 100)),
            autoSaveToDrive,
          },
        }),
      });
      const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
      onSettingsConfirmed(confirmed);
      await refreshUserDoc();
      toast({ title: 'Digest schedule saved', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to save schedule',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <Card className="space-y-5">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--accent)]/12 text-[var(--accent)]">
              <Clock className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div>
              <CardTitle>Daily Digest Schedule</CardTitle>
              <CardDescription>
                Runs automatically once per day at your chosen local time.
              </CardDescription>
            </div>
          </div>
          <Badge variant={enabled ? 'accent' : 'outline'}>
            {enabled ? 'Enabled' : 'Paused'}
          </Badge>
        </CardHeader>

        <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
          <div>
            <p className="text-sm font-medium">Enable automatic daily digest</p>
            <p className="text-xs text-[var(--text-muted)]">
              Next run at <span className="font-mono text-[var(--text)]">{nextRunText}</span>
            </p>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            aria-label="Enable daily digest schedule"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="schedule-time" className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Daily Run Time
            </label>
            <Input
              id="schedule-time"
              type="time"
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="schedule-tz" className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Timezone
            </label>
            <select
              id="schedule-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-sm text-[var(--text)]"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="papers-to-read" className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Papers to deeply read (1–15)
            </label>
            <Input
              id="papers-to-read"
              type="number"
              min={1}
              max={15}
              value={papersToRead}
              onChange={(e) => setPapersToRead(Number(e.target.value))}
            />
          </div>

          <div>
            <label htmlFor="max-considered" className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Max papers considered (10–200)
            </label>
            <Input
              id="max-considered"
              type="number"
              min={10}
              max={200}
              value={maxPapersConsidered}
              onChange={(e) => setMaxPapersConsidered(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-4">
          <div>
            <p className="text-sm font-medium">Auto-save report to Google Drive</p>
            <p className="text-xs text-[var(--text-muted)]">
              Uploads each scheduled digest into your &ldquo;PaperPilot Reports&rdquo; Drive folder.
            </p>
          </div>
          <Switch
            checked={autoSaveToDrive}
            onCheckedChange={setAutoSaveToDrive}
            aria-label="Auto-save to Google Drive"
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Saving…
            </>
          ) : (
            'Save Schedule'
          )}
        </Button>
      </div>
    </form>
  );
}
