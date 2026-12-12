'use client';

import * as React from 'react';
import { Loader2, Plus, Tag, X } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { TopicRule, UserDoc, UserSettings } from '@/types/domain';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

const ARXIV_PRESETS = [
  { id: 'cs.AI', label: 'AI (cs.AI)' },
  { id: 'cs.LG', label: 'Machine Learning (cs.LG)' },
  { id: 'cs.CL', label: 'NLP / Computation & Language (cs.CL)' },
  { id: 'cs.CV', label: 'Computer Vision (cs.CV)' },
  { id: 'cs.RO', label: 'Robotics (cs.RO)' },
  { id: 'cs.IR', label: 'Information Retrieval (cs.IR)' },
  { id: 'stat.ML', label: 'Statistics ML (stat.ML)' },
];

export function TopicsSettingsTab({
  settings,
  onSettingsConfirmed,
}: {
  settings: UserSettings;
  onSettingsConfirmed: (doc: UserDoc) => void;
}) {
  const { getIdToken, refreshUserDoc } = useAuth();
  const { toast } = useToast();

  const [topics, setTopics] = React.useState<TopicRule[]>(settings.topics);
  const [excluded, setExcluded] = React.useState<string[]>(settings.excludedKeywords);
  const [categories, setCategories] = React.useState<string[]>(settings.sources.arxivCategories);
  const [hfDaily, setHfDaily] = React.useState<boolean>(settings.sources.huggingFaceDaily);

  const [newKeyword, setNewKeyword] = React.useState('');
  const [newWeight, setNewWeight] = React.useState<number>(4);
  const [newExcluded, setNewExcluded] = React.useState('');
  const [customCategory, setCustomCategory] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setTopics(settings.topics);
    setExcluded(settings.excludedKeywords);
    setCategories(settings.sources.arxivCategories);
    setHfDaily(settings.sources.huggingFaceDaily);
  }, [settings]);

  const handleAddTopic = () => {
    const kw = newKeyword.trim().toLowerCase();
    if (!kw) return;
    if (topics.some((t) => t.keyword.toLowerCase() === kw)) {
      toast({ title: 'Keyword already added', variant: 'info' });
      return;
    }
    setTopics((prev) => [...prev, { keyword: kw, weight: newWeight }]);
    setNewKeyword('');
  };

  const handleAddExcluded = () => {
    const kw = newExcluded.trim().toLowerCase();
    if (!kw || excluded.includes(kw)) return;
    setExcluded((prev) => [...prev, kw]);
    setNewExcluded('');
  };

  const toggleCategory = (cat: string) => {
    setCategories((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) {
          toast({ title: 'Keep at least one arXiv category', variant: 'info' });
          return prev;
        }
        return prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch<UserDoc>('/api/settings', getIdToken, {
        method: 'PATCH',
        body: JSON.stringify({
          topics,
          excludedKeywords: excluded,
          sources: {
            arxivCategories: categories,
            huggingFaceDaily: hfDaily,
          },
        }),
      });
      const confirmed = await apiFetch<UserDoc>('/api/settings', getIdToken);
      onSettingsConfirmed(confirmed);
      await refreshUserDoc();
      toast({ title: 'Research topics saved', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to save topics',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--highlight)]/12 text-[var(--highlight)]">
              <Tag className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div>
              <CardTitle>Tracked Keywords &amp; Weights</CardTitle>
              <CardDescription>
                Papers matching your keywords are ranked higher (weight 1 = low, 5 = highest priority).
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTopic();
              }
            }}
            placeholder="Add keyword (e.g. tool use, speculative decoding)"
            aria-label="New research keyword"
            className="flex-1"
          />
          <select
            value={newWeight}
            onChange={(e) => setNewWeight(Number(e.target.value))}
            aria-label="Keyword weight"
            className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-sm text-[var(--text)]"
          >
            {[1, 2, 3, 4, 5].map((w) => (
              <option key={w} value={w}>
                Weight {w}
              </option>
            ))}
          </select>
          <Button variant="secondary" onClick={handleAddTopic}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Add
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {topics.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No tracked keywords yet. Papers will be ranked purely by daily trend.
            </p>
          ) : (
            topics.map((t) => (
              <Badge key={t.keyword} variant="highlight" className="gap-2 py-1 pl-2.5 pr-1.5">
                <span>{t.keyword}</span>
                <span className="font-mono text-[10px] opacity-80">w:{t.weight}</span>
                <button
                  type="button"
                  onClick={() =>
                    setTopics((prev) => prev.filter((item) => item.keyword !== t.keyword))
                  }
                  aria-label={`Remove ${t.keyword}`}
                  className="rounded p-0.5 hover:bg-black/15 cursor-pointer"
                >
                  <X className="h-3 w-3" strokeWidth={1.5} />
                </button>
              </Badge>
            ))
          )}
        </div>

        <div className="mt-6 border-t border-[var(--border)] pt-5">
          <h4 className="text-sm font-medium">Excluded Keywords</h4>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Papers containing excluded keywords are filtered out before deep reading.
          </p>
          <div className="mt-3 flex gap-2">
            <Input
              value={newExcluded}
              onChange={(e) => setNewExcluded(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddExcluded();
                }
              }}
              placeholder="Exclude keyword (e.g. survey, quantum)"
              aria-label="Excluded keyword"
            />
            <Button variant="secondary" onClick={handleAddExcluded}>
              Exclude
            </Button>
          </div>
          {excluded.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {excluded.map((kw) => (
                <Badge key={kw} variant="danger" className="gap-1.5 py-1 pl-2.5 pr-1.5">
                  <span>{kw}</span>
                  <button
                    type="button"
                    onClick={() => setExcluded((prev) => prev.filter((x) => x !== kw))}
                    aria-label={`Remove excluded ${kw}`}
                    className="rounded p-0.5 hover:bg-black/15 cursor-pointer"
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card className="space-y-4">
        <div>
          <CardTitle>Paper Sources</CardTitle>
          <CardDescription>
            Select arXiv categories and whether to include Hugging Face Daily Papers.
          </CardDescription>
        </div>

        <div className="flex flex-wrap gap-2">
          {ARXIV_PRESETS.map((preset) => {
            const active = categories.includes(preset.id);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => toggleCategory(preset.id)}
                className={`rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          {categories
            .filter((c) => !ARXIV_PRESETS.some((p) => p.id === c))
            .map((custom) => (
              <button
                key={custom}
                type="button"
                onClick={() => toggleCategory(custom)}
                className="rounded-[8px] border border-[var(--primary)] bg-[var(--primary)]/15 px-3 py-1.5 font-mono text-xs text-[var(--primary)] cursor-pointer"
              >
                {custom} ×
              </button>
            ))}
        </div>

        <div className="flex max-w-sm gap-2">
          <Input
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value)}
            placeholder="Custom arXiv category (e.g. cs.SE)"
            aria-label="Custom arXiv category"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const cat = customCategory.trim();
              if (cat && !categories.includes(cat)) {
                setCategories((prev) => [...prev, cat]);
                setCustomCategory('');
              }
            }}
          >
            Add
          </Button>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-4">
          <div>
            <p className="text-sm font-medium">Include Hugging Face Daily Papers</p>
            <p className="text-xs text-[var(--text-muted)]">
              Adds community upvotes as a small tie-breaker signal during ranking.
            </p>
          </div>
          <Switch
            checked={hfDaily}
            onCheckedChange={setHfDaily}
            aria-label="Toggle Hugging Face Daily Papers"
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button variant="primary" disabled={saving} onClick={handleSave}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              Saving…
            </>
          ) : (
            'Save Research Topics'
          )}
        </Button>
      </div>
    </div>
  );
}
