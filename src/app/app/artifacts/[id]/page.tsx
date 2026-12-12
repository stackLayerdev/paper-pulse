'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { doc, onSnapshot } from 'firebase/firestore';
import { useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  Loader2,
} from 'lucide-react';
import { getFirebaseDb } from '@/lib/firebase/client';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import type { ArtifactRecord, UserDoc } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

export default function ArtifactViewerPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const artifactId = params.id;
  const { user, getIdToken } = useAuth();
  const settingsQuery = useQuery({
    queryKey: ['user-settings', user?.uid],
    enabled: Boolean(user),
    queryFn: () => apiFetch<UserDoc>('/api/settings', getIdToken),
  });
  const userDoc = settingsQuery.data;
  const { toast } = useToast();

  const [artifact, setArtifact] = React.useState<ArtifactRecord | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [copied, setCopied] = React.useState(false);
  const [savingDrive, setSavingDrive] = React.useState(false);
  const [duplicateOpen, setDuplicateOpen] = React.useState(false);

  React.useEffect(() => {
    if (!user || !artifactId) return;
    const db = getFirebaseDb();
    const unsub = onSnapshot(doc(db, `users/${user.uid}/artifacts/${artifactId}`), (snap) => {
      if (snap.exists()) {
        setArtifact({ id: snap.id, ...(snap.data() as Omit<ArtifactRecord, 'id'>) });
      }
      setLoading(false);
    });
    return () => unsub();
  }, [artifactId, user]);

  const headings = React.useMemo(() => {
    if (!artifact?.markdown) return [];
    return artifact.markdown
      .split('\n')
      .filter((line) => line.startsWith('## '))
      .map((line) => {
        const text = line.replace(/^##\s+/, '').trim();
        const slug = text
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-');
        return { text, slug };
      });
  }, [artifact?.markdown]);

  const handleCopyMarkdown = async () => {
    if (!artifact) return;
    await navigator.clipboard.writeText(artifact.markdown);
    setCopied(true);
    toast({ title: 'Markdown copied', variant: 'success' });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = async (format: 'md' | 'html' | 'pdf') => {
    if (!artifact) return;
    const token = await getIdToken();
    const res = await fetch(`/api/artifacts/${artifact.id}/export?format=${format}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      toast({ title: 'Download failed', variant: 'error' });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact.title.replace(/[^a-z0-9-_]+/gi, '-')}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveToDrive = async (mode?: 'replace' | 'copy') => {
    if (!artifact) return;
    if (!userDoc?.settings.drive.connected) {
      toast({
        title: 'Google Drive not connected',
        description: 'Connect Google Drive in Settings first.',
        variant: 'info',
      });
      router.push('/app/settings?tab=drive');
      return;
    }

    setSavingDrive(true);
    setDuplicateOpen(false);
    try {
      await apiFetch(`/api/artifacts/${artifact.id}/drive`, getIdToken, {
        method: 'POST',
        body: JSON.stringify(mode ? { mode } : {}),
      });
      toast({ title: 'Saved to Google Drive', variant: 'success' });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setDuplicateOpen(true);
      } else {
        toast({
          title: 'Google Drive export failed',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      }
    } finally {
      setSavingDrive(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!artifact) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <p className="text-sm text-[var(--text-muted)]">Artifact not found.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/app/artifacts"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <div>
            <h1 className="text-xl font-semibold tracking-[-0.02em]">{artifact.title}</h1>
            <p className="text-xs text-[var(--text-muted)]">
              {new Date(artifact.createdAt).toLocaleString()}
              {artifact.drive?.savedAt
                ? ` · Saved to Drive ${new Date(artifact.drive.savedAt).toLocaleString()}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleCopyMarkdown}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            Copy MD
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleDownload('md')}>
            <Download className="h-3.5 w-3.5" />
            MD
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleDownload('html')}>
            <Download className="h-3.5 w-3.5" />
            HTML
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleDownload('pdf')}>
            <Download className="h-3.5 w-3.5" />
            PDF
          </Button>

          {artifact.drive?.webViewLink && (
            <a
              href={artifact.drive.webViewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-3 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/20"
            >
              Open in Drive
              <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
            </a>
          )}

          <Button
            variant="primary"
            size="sm"
            disabled={savingDrive}
            onClick={() => handleSaveToDrive()}
          >
            {savingDrive ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                Saving…
              </>
            ) : (
              <>
                <HardDrive className="h-3.5 w-3.5" strokeWidth={1.5} />
                {artifact.drive ? 'Save to Google Drive again' : 'Save to Google Drive'}
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <Card className="sticky top-20 space-y-2 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Contents
            </p>
            <nav className="space-y-1.5 text-xs">
              {headings.map((h) => (
                <a
                  key={h.slug}
                  href={`#${h.slug}`}
                  className="block truncate text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {h.text}
                </a>
              ))}
            </nav>
          </Card>
        </aside>

        <Card className="p-6 sm:p-10">
          <article className="prose-report max-w-none space-y-4">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h2: ({ children, ...props }) => {
                  const text = String(children);
                  const slug = text
                    .toLowerCase()
                    .replace(/[^a-z0-9\s-]/g, '')
                    .replace(/\s+/g, '-');
                  return (
                    <h2 id={slug} className="mt-8 scroll-mt-20 text-xl font-semibold" {...props}>
                      {children}
                    </h2>
                  );
                },
                a: ({ children, ...props }) => (
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--primary)] underline"
                    {...props}
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {artifact.markdown}
            </ReactMarkdown>
          </article>
        </Card>
      </div>

      <Dialog open={duplicateOpen} onOpenChange={setDuplicateOpen}>
        <DialogContent className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold">Already saved to Google Drive</h3>
            <p className="text-sm text-[var(--text-muted)]">
              This report already exists in your PaperPilot Reports folder. Would you like to
              replace the existing file or save a new copy?
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => handleSaveToDrive('copy')}>
              Save a copy
            </Button>
            <Button variant="primary" onClick={() => handleSaveToDrive('replace')}>
              Replace existing
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
