'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function AppError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-md p-6">
      <Card className="p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-[var(--danger)]" strokeWidth={1.5} />
        <h2 className="mt-3 text-base font-semibold">Workspace Error</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {error.message || 'Failed to load this view.'}
        </p>
        <Button variant="secondary" size="sm" onClick={reset} className="mt-4">
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          Retry
        </Button>
      </Card>
    </div>
  );
}
