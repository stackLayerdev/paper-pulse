'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Check, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const INTEREST_OPTIONS = [
  'Machine Learning & LLMs',
  'Retrieval-Augmented Generation',
  'Biomedical & Healthcare',
  'Systems & Distributed Computing',
  'Human-Computer Interaction',
  'Economics & Policy',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, profile, loading, updateProfile } = useAuth();
  const [step, setStep] = React.useState(0);
  const [displayName, setDisplayName] = React.useState('');
  const [interests, setInterests] = React.useState<string[]>([]);
  const [preferredProvider, setPreferredProvider] = React.useState<
    'builtin' | 'openai' | 'anthropic' | 'gemini'
  >('builtin');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && profile?.onboardingCompleted) {
      router.replace('/dashboard');
    } else if (profile) {
      setDisplayName(profile.displayName || '');
      setInterests(profile.interests || []);
      setPreferredProvider(profile.preferredProvider || 'builtin');
    }
  }, [loading, user, profile, router]);

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleComplete = async () => {
    setSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim() || 'Researcher',
        interests,
        preferredProvider,
        preferredModel:
          preferredProvider === 'openai'
            ? 'gpt-4o-mini'
            : preferredProvider === 'anthropic'
              ? 'claude-3-5-sonnet-latest'
              : preferredProvider === 'gemini'
                ? 'gemini-2.0-flash'
                : 'paperpulse-research-synthesizer',
        onboardingCompleted: true,
      });
      router.replace('/dashboard');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4 py-12">
      <Card className="w-full max-w-xl p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-400" />
            <span className="text-sm font-semibold">PaperPulse Setup</span>
          </div>
          <span className="text-xs text-[var(--text-muted)]">Step {step + 1} of 4</span>
        </div>

        {step === 0 && (
          <div className="mt-6 space-y-4">
            <h1 className="text-2xl font-bold">Welcome to PaperPulse</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Let&apos;s personalize your multi-agent research workspace. This takes less than a
              minute.
            </p>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Display Name
              </label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="mt-6 space-y-4">
            <h2 className="text-xl font-bold">Research Interests</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Select topics you explore most often (optional).
            </p>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const selected = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-indigo-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-4">
            <h2 className="text-xl font-bold">Default AI Provider</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Use the built-in academic synthesizer or bring your own session-only API key in
              Settings later.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { id: 'builtin', name: 'Built-in Synthesizer', desc: 'Zero setup required' },
                { id: 'openai', name: 'OpenAI (Session Key)', desc: 'GPT-4o / GPT-4o-mini' },
                { id: 'anthropic', name: 'Anthropic (Session Key)', desc: 'Claude 3.5 Sonnet' },
                { id: 'gemini', name: 'Google Gemini (Session Key)', desc: 'Gemini 2.0 Flash' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setPreferredProvider(opt.id as 'builtin' | 'openai' | 'anthropic' | 'gemini')
                  }
                  className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    preferredProvider === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <p className="text-sm font-semibold">{opt.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-4">
            <h2 className="text-xl font-bold">Meet Your First Agent</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Activate agents in any chat using their hashtag or the Agents directory.
            </p>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="h-5 w-5 text-indigo-400" />
                  <div>
                    <p className="text-sm font-semibold">Research Agent</p>
                    <p className="text-xs text-indigo-400">#research</p>
                  </div>
                </div>
                <Badge variant="success">Available</Badge>
              </div>
              <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                Searches OpenAlex, Semantic Scholar, Crossref, and arXiv, ranks important papers,
                and generates downloadable PDF reports.
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between">
          <Button
            variant="ghost"
            disabled={step === 0 || saving}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            Back
          </Button>
          {step < 3 ? (
            <Button variant="primary" onClick={() => setStep((s) => s + 1)}>
              Continue
            </Button>
          ) : (
            <Button variant="primary" disabled={saving} onClick={handleComplete}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                'Open Workspace'
              )}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
