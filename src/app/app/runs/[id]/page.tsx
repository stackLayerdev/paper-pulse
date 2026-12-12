'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  XCircle,
} from 'lucide-react';
import { getFirebaseDb } from '@/lib/firebase/client';
import type { RunEvent, RunPaper, RunRecord } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function RunDetailPage() {
  const params = useParams<{ id: string }>();
  const runId = params.id;
  const { user } = useAuth();

  const [run, setRun] = React.useState<RunRecord | null>(null);
  const [events, setEvents] = React.useState<RunEvent[]>([]);
  const [papers, setPapers] = React.useState<RunPaper[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [expandedEventIds, setExpandedEventIds] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    if (!user || !runId) return;
    const db = getFirebaseDb();

    const unsubRun = onSnapshot(doc(db, `users/${user.uid}/runs/${runId}`), (snap) => {
      if (snap.exists()) {
        setRun({ id: snap.id, ...(snap.data() as Omit<RunRecord, 'id'>) });
      }
      setLoading(false);
    });

    const unsubEvents = onSnapshot(
      query(collection(db, `users/${user.uid}/runs/${runId}/events`), orderBy('ts', 'asc')),
      (snap) => {
        setEvents(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RunEvent, 'id'>) })));
      },
    );

    const unsubPapers = onSnapshot(
      query(collection(db, `users/${user.uid}/runs/${runId}/papers`), orderBy('score', 'desc')),
      (snap) => {
        setPapers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RunPaper, 'id'>) })));
      },
    );

    return () => {
      unsubRun();
      unsubEvents();
      unsubPapers();
    };
  }, [runId, user]);

  const toggleEvent = (id: string) => {
    setExpandedEventIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/app/runs"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.5} />
              <h1 className="text-xl font-semibold tracking-[-0.02em]">
                Run Timeline
              </h1>
              {run && (
                <Badge
                  variant={
                    run.status === 'completed'
                      ? 'success'
                      : run.status === 'failed'
                        ? 'danger'
                        : 'accent'
                  }
                >
                  {run.status}
                </Badge>
              )}
            </div>
            <p className="font-mono text-xs text-[var(--text-muted)]">{runId}</p>
          </div>
        </div>

        {run?.artifactId && (
          <Link
            href={`/app/artifacts/${run.artifactId}`}
            className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--primary)] px-4 text-sm font-medium text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
          >
            <FileText className="h-4 w-4" strokeWidth={1.5} />
            Open Report Artifact
          </Link>
        )}
      </div>

      {run?.error && (
        <Card className="border-[var(--danger)]/40 bg-[var(--danger)]/10 p-4 text-sm text-[var(--danger)]">
          {run.error}
        </Card>
      )}

      <Card className="space-y-3 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Execution Steps
        </h2>
        <div className="space-y-2">
          {events.map((ev) => {
            const expanded = Boolean(expandedEventIds[ev.id]);
            const hasDetails = Boolean(ev.input || ev.output);
            return (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)]"
              >
                <button
                  type="button"
                  onClick={() => hasDetails && toggleEvent(ev.id)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    {ev.status === 'done' ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />
                    ) : ev.status === 'failed' ? (
                      <XCircle className="h-4 w-4 text-[var(--danger)]" strokeWidth={1.75} />
                    ) : ev.status === 'running' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" strokeWidth={1.75} />
                    ) : (
                      <Clock className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                    )}
                    <span className="text-sm font-medium">{ev.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {typeof ev.durationMs === 'number' && (
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {ev.durationMs}ms
                      </span>
                    )}
                    {hasDetails &&
                      (expanded ? (
                        <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                      ))}
                  </div>
                </button>
                {expanded && hasDetails && (
                  <pre className="max-h-60 overflow-auto border-t border-[var(--border)] bg-[var(--surface-1)] p-3 font-mono text-xs text-[var(--text-muted)]">
                    {JSON.stringify({ input: ev.input, output: ev.output }, null, 2)}
                  </pre>
                )}
              </motion.div>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Papers Considered ({papers.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                <th className="py-2 pr-3">Paper</th>
                <th className="py-2 pr-3">Keywords</th>
                <th className="py-2 pr-3">Score</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {papers.map((p) => (
                <tr key={p.id} className="align-top">
                  <td className="py-3 pr-3 font-medium">
                    <a
                      href={p.links.abstract}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--primary)] hover:underline"
                    >
                      {p.title}
                      <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                    </a>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="flex flex-wrap gap-1">
                      {p.keywords.slice(0, 4).map((kw) => (
                        <Badge key={kw} variant="highlight" className="text-[11px]">
                          {kw}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 pr-3 font-mono text-xs text-[var(--highlight)]">
                    {p.score === -Infinity ? '—' : p.score}
                  </td>
                  <td className="py-3 pr-3">
                    <Badge variant={p.selected ? 'success' : 'outline'}>
                      {p.selected ? `Selected (${p.readDepth})` : 'Skipped'}
                    </Badge>
                  </td>
                  <td className="py-3 text-xs text-[var(--text-muted)]">{p.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
