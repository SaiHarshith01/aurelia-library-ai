import React from 'react';
import { AlertTriangle, BookOpen } from 'lucide-react';
import { Button } from '@/components/common/Button';

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-panel)] border border-dashed border-line-strong bg-surface/70 px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted mb-4">
        {icon ?? <BookOpen className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="font-serif text-xl font-medium text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-ink-muted leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load records',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-panel)] border border-status-unavailable/25 bg-status-unavailable-bg/40 px-6 py-12 text-center">
      <AlertTriangle className="h-6 w-6 text-status-unavailable mb-3" aria-hidden="true" />
      <h3 className="font-serif text-lg font-medium text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-secondary">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function BookGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="space-y-3">
          <div className="aspect-[3/4] w-full rounded-[var(--radius-control)] skeleton-shimmer" />
          <div className="h-4 w-4/5 rounded skeleton-shimmer" />
          <div className="h-3 w-3/5 rounded skeleton-shimmer" />
          <div className="h-3 w-2/5 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-line bg-surface divide-y divide-line overflow-hidden">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="h-4 w-4 rounded skeleton-shimmer shrink-0" />
          <div className="h-4 w-1/3 rounded skeleton-shimmer" />
          <div className="h-4 w-1/5 rounded skeleton-shimmer" />
          <div className="h-4 w-20 rounded skeleton-shimmer ml-auto" />
        </div>
      ))}
    </div>
  );
}
