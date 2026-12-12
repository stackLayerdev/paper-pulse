'use client';

import * as React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
      <Card className="w-full max-w-md p-6 text-center">
        <AlertCircle className="mx-auto h-9 w-9 text-[var(--danger)]" strokeWidth={1.5} />
        <h1 className="mt-3 text-lg font-semibold tracking-[-0.02em]">
          Something went wrong
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          {error.message || 'An unexpected error occurred while rendering this view.'}
        </p>
        <Button variant="primary" size="md" onClick={reset} className="mt-5">
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          Try again
        </Button>
      </Card>
    </div>
  );
}
