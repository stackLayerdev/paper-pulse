'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Download, Loader2, Trash2, User } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { UserDoc, UserProfile } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export function AccountSettingsTab({
  profile,
  onSettingsConfirmed,
}: {
  profile: UserProfile;
  onSettingsConfirmed: (doc: UserDoc) => void;
}) {
  const router = useRouter();
  const { getIdToken, refreshUserDoc, signOut } = useAuth();
  const { toast } = useToast();

  const [displayName, setDisplayName] = React.useState(profile.displayName);
  const [saving, setSaving] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleteConfirm, setDeleteConfirm] = React.useState('');
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    setDisplayName(profile.displayName);
  }, [profile.displayName]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch<UserDoc>('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({
          profile: { displayName: displayName.trim() || 'Researcher' },
        }),
      });
      const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
      onSettingsConfirmed(confirmed);
      await refreshUserDoc();
      toast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to update profile',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/account/export', getIdToken);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `paperpilot-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: 'Data export downloaded', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to export data',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE') return;
    setDeleting(true);
    try {
      await apiFetch('/api/account/delete', getIdToken, {
        method: 'DELETE',
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      await signOut().catch(() => {});
      toast({ title: 'Account and all data deleted', variant: 'info' });
      router.replace('/');
    } catch (err) {
      toast({
        title: 'Account deletion failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--primary)]/12 text-[var(--primary)]">
              <User className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Your Google account identity in PaperPilot.</CardDescription>
            </div>
          </div>
        </CardHeader>

        <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Display Name
            </label>
            <Input
              id="profile-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="profile-email" className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Email
            </label>
            <Input id="profile-email" value={profile.email} disabled />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  Saving…
                </>
              ) : (
                'Save Profile'
              )}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4">
        <div>
          <CardTitle>Export &amp; Deletion</CardTitle>
          <CardDescription>
            Download a full JSON copy of your workspace or permanently erase everything.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <div>
            <p className="text-sm font-medium">Export my data</p>
            <p className="text-xs text-[var(--text-muted)]">
              Includes profile, non-secret settings, agents, runs, artifacts, and conversations.
            </p>
          </div>
          <Button variant="secondary" size="sm" disabled={exporting} onClick={handleExport}>
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            {exporting ? 'Exporting…' : 'Export JSON'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-4">
          <div>
            <p className="text-sm font-medium text-[var(--danger)]">Delete account and all data</p>
            <p className="text-xs text-[var(--text-muted)]">
              Removes encrypted secrets, revokes Google Drive access, and deletes all reports and history.
            </p>
          </div>

          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger asChild>
              <Button variant="danger" size="sm">
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Delete Account
              </Button>
            </DialogTrigger>
            <DialogContent
              title="Permanently delete your account?"
              description="This erases all reports, runs, conversations, and encrypted secrets. Type DELETE below to confirm."
            >
              <div className="space-y-4">
                <Input
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="Type DELETE to confirm"
                  aria-label="Type DELETE to confirm"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    disabled={deleteConfirm !== 'DELETE' || deleting}
                    onClick={handleDeleteAccount}
                  >
                    {deleting ? 'Deleting…' : 'Confirm Delete'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </Card>
    </div>
  );
}
