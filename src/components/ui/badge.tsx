import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'primary'
    | 'accent'
    | 'highlight'
    | 'success'
    | 'warning'
    | 'danger'
    | 'outline';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]',
    primary: 'bg-[var(--primary)]/12 text-[var(--primary)] border-[var(--primary)]/30',
    accent: 'bg-[var(--accent)]/12 text-[var(--accent)] border-[var(--accent)]/30',
    highlight: 'bg-[var(--highlight)]/12 text-[var(--highlight)] border-[var(--highlight)]/30',
    success: 'bg-[var(--success)]/12 text-[var(--success)] border-[var(--success)]/30',
    warning: 'bg-[var(--warning)]/12 text-[var(--warning)] border-[var(--warning)]/30',
    danger: 'bg-[var(--danger)]/12 text-[var(--danger)] border-[var(--danger)]/30',
    outline: 'bg-transparent text-[var(--text-muted)] border-[var(--border)]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[8px] border px-2 py-0.5 text-xs font-medium',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
