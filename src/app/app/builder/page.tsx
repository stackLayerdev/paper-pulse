import { notFound } from 'next/navigation';
import { isBotBuilderEnabled } from '@/lib/flags';

export default function BuilderPage() {
  if (!isBotBuilderEnabled()) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">Bot Builder (V2)</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        Conversational agent builder UI is scheduled for V2.
      </p>
    </div>
  );
}
