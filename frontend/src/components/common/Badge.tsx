import React from 'react';
import { cn } from '@/utils/cn';

type BadgeTone = 'neutral' | 'accent' | 'available' | 'limited' | 'unavailable' | 'info';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-muted text-ink-secondary border-line',
  accent: 'bg-accent-soft text-accent-ink border-accent/20',
  available: 'bg-status-available-bg text-status-available border-status-available/20',
  limited: 'bg-status-limited-bg text-status-limited border-status-limited/25',
  unavailable: 'bg-status-unavailable-bg text-status-unavailable border-status-unavailable/20',
  info: 'bg-status-info-bg text-status-info border-status-info/20',
};

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-4 tracking-[0.01em] whitespace-nowrap',
        toneClasses[tone],
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full shrink-0',
            tone === 'available' && 'bg-status-available',
            tone === 'limited' && 'bg-status-limited',
            tone === 'unavailable' && 'bg-status-unavailable',
            tone === 'accent' && 'bg-accent',
            tone === 'info' && 'bg-status-info',
            tone === 'neutral' && 'bg-ink-muted'
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
