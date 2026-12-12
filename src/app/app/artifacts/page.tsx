'use client';

import * as React from 'react';
import Link from 'next/link';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { FileText, HardDrive } from 'lucide-react';
import { getFirebaseDb } from '@/lib/firebase/client';
import type { ArtifactRecord } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AsyncEmptyState, Skeleton } from '@/components/ui/skeleton';

export default function ArtifactsPage() {
  const { user } = useAuth();
  const [artifacts, setArtifacts] = React.useState<ArtifactRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');

  React.useEffect(() => {
    if (!user) return;
    const db = getFirebaseDb();
    const unsub = onSnapshot(
      query(collection(db, `users/${user.uid}/artifacts`), orderBy('createdAt', 'desc')),
      (snap) => {
        setArtifacts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ArtifactRecord, 'id'>) })),
        );
        setLoading(false);
      },
    );
    return () => unsub();
  }, [user]);

  const filtered = artifacts.filter(
    (a) =>
      !search.trim() ||
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.agentId.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileText className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.5} />
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em]">Artifacts</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Saved research digests and reports. Read in serif view, download, or export to Drive.
            </p>
          </div>
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter artifacts…"
          className="w-full sm:w-64"
        />
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <AsyncEmptyState
          title="No artifacts yet"
          description="Run the Daily Research Digest agent to generate your first report."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((artifact) => (
            <Link key={artifact.id} href={`/app/artifacts/${artifact.id}`} className="block">
              <Card className="space-y-2.5 p-4 transition-colors hover:bg-[var(--surface-2)]">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-base leading-snug">{artifact.title}</h2>
                  {artifact.drive && (
                    <Badge variant="success" className="shrink-0">
                      <HardDrive className="mr-1 h-3 w-3" strokeWidth={1.5} />
                      Drive
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {artifact.agentId} · {new Date(artifact.createdAt).toLocaleString()}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
