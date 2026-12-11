'use client';

import * as React from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  HardDrive,
  Maximize2,
  Minimize2,
  Search,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { MarkdownRenderer } from '@/components/workspace/markdown-renderer';
import { useSessionApiKeys } from '@/components/providers/api-key-provider';
import { useToast } from '@/components/ui/toast';
import {
  downloadResearchReportPdf,
  generateResearchReportPdf,
} from '@/lib/documents/pdf';
import type { DocumentRecord } from '@/types/domain';

interface DocumentViewerProps {
  document: DocumentRecord;
  onClose: () => void;
}

export function DocumentViewer({ document, onClose }: DocumentViewerProps) {
  const { driveAccessToken } = useSessionApiKeys();
  const { toast } = useToast();
  const [fullscreen, setFullscreen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<'report' | 'sources'>('report');
  const [savingDrive, setSavingDrive] = React.useState(false);

  const handleSaveToDrive = async () => {
    if (!driveAccessToken) {
      toast({
        title: 'Google Drive not connected',
        description: 'Open Settings → Connected Services → Google Drive to connect.',
        variant: 'info',
      });
      return;
    }
    setSavingDrive(true);
    try {
      const pdfBlob = generateResearchReportPdf(document.report);
      const metadata = {
        name: `${document.title.slice(0, 64)}.pdf`,
        mimeType: 'application/pdf',
      };
      const form = new FormData();
      form.append(
        'metadata',
        new Blob([JSON.stringify(metadata)], { type: 'application/json' })
      );
      form.append('file', pdfBlob);

      const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${driveAccessToken}` },
          body: form,
        }
      );
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          errBody?.error?.message || `Drive upload failed (HTTP ${res.status})`
        );
      }
      toast({ title: 'Saved PDF to Google Drive', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Drive upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingDrive(false);
    }
  };

  const headings = React.useMemo(() => {
    return document.markdownContent
      .split('\n')
      .filter((line) => /^#{1,3}\s+/.test(line))
      .map((line) => line.replace(/^#{1,3}\s+/, '').trim());
  }, [document.markdownContent]);

  const filteredMarkdown = React.useMemo(() => {
    if (!searchTerm.trim()) return document.markdownContent;
    const q = searchTerm.trim().toLowerCase();
    const sections = document.markdownContent.split('\n\n');
    const matched = sections.filter((s) => s.toLowerCase().includes(q));
    return matched.length > 0
      ? matched.join('\n\n')
      : `_No sections matched "${searchTerm}"._`;
  }, [document.markdownContent, searchTerm]);

  return (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[var(--bg-primary)]'
          : 'flex h-full flex-col bg-[var(--bg-secondary)]'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {document.title}
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              {document.report.selectedPapers.length} verified sources ·{' '}
              {new Date(document.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadResearchReportPdf(document.report)}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Download PDF</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={savingDrive}
            onClick={handleSaveToDrive}
            title="Save PDF to Google Drive"
          >
            <HardDrive className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {savingDrive ? 'Saving…' : 'Save to Drive'}
            </span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setFullscreen((v) => !v)}
            aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
          >
            {fullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close document viewer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('report')}
            className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer ${
              activeTab === 'report'
                ? 'bg-[var(--accent-soft)] text-indigo-300'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Full Report
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sources')}
            className={`rounded-lg px-3 py-1 text-xs font-medium cursor-pointer ${
              activeTab === 'sources'
                ? 'bg-[var(--accent-soft)] text-indigo-300'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Sources ({document.report.selectedPapers.length})
          </button>
        </div>

        {activeTab === 'report' && (
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter report…"
              className="h-7 pl-8 text-xs"
            />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {fullscreen && activeTab === 'report' && headings.length > 0 && (
          <aside className="hidden w-56 shrink-0 overflow-y-auto border-r border-[var(--border-subtle)] p-4 lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Outline
            </p>
            <ul className="mt-2.5 space-y-1.5">
              {headings.slice(0, 16).map((h, i) => (
                <li
                  key={`${h}-${i}`}
                  className="truncate text-xs text-[var(--text-secondary)]"
                  title={h}
                >
                  {h}
                </li>
              ))}
            </ul>
          </aside>
        )}

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {activeTab === 'report' ? (
            <div className="mx-auto max-w-3xl">
              <MarkdownRenderer content={filteredMarkdown} />
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-3">
              {document.report.selectedPapers.map((paper, idx) => (
                <div
                  key={paper.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                      [{idx + 1}] {paper.title}
                    </h4>
                    <Badge variant="outline">{paper.sourceProvider}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {paper.authors.join(', ') || 'Unknown authors'} · {paper.venue} ({paper.year})
                    · {paper.citationCount.toLocaleString()} citations
                  </p>
                  {paper.abstract && (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      {paper.abstract}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={paper.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-indigo-300 hover:underline"
                    >
                      Original Paper <ExternalLink className="h-3 w-3" />
                    </a>
                    {paper.pdfUrl && (
                      <a
                        href={paper.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        Open PDF <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {paper.doi && (
                      <a
                        href={`https://doi.org/${paper.doi}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        DOI: {paper.doi}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
