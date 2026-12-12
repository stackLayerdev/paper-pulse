import * as React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-[8px] bg-[var(--surface-2)]',
        className
      )}
      {...props}
    />
  );
}

export function AsyncErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="flex flex-col items-center justify-center py-10 text-center">
      <AlertCircle className="h-8 w-8 text-[var(--danger)]" strokeWidth={1.5} />
      <h3 className="mt-3 text-base font-semibold text-[var(--text)]">{title}</h3>
      {message && (
        <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">{message}</p>
      )}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          Retry
        </Button>
      )}
    </Card>
  );
}

export function AsyncEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center py-12 text-center">
      {icon && <div className="text-[var(--text-muted)]">{icon}</div>}
      <h3 className="mt-3 text-base font-semibold text-[var(--text)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}
