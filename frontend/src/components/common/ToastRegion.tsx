import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { cn } from '@/utils/cn';

export function ToastRegion() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'flex items-start gap-3 rounded-[var(--radius-panel)] bg-surface border border-line p-3.5 shadow-paper-md transition-all duration-200',
            toast.tone === 'error' && 'border-status-unavailable/30',
            toast.tone === 'success' && 'border-status-available/30'
          )}
        >
          {toast.tone === 'success' && (
            <CheckCircle2 className="h-4 w-4 text-status-available shrink-0 mt-0.5" aria-hidden="true" />
          )}
          {toast.tone === 'error' && (
            <AlertCircle className="h-4 w-4 text-status-unavailable shrink-0 mt-0.5" aria-hidden="true" />
          )}
          {(toast.tone === 'info' || toast.tone === 'warning') && (
            <Info
              className={cn(
                'h-4 w-4 shrink-0 mt-0.5',
                toast.tone === 'warning' ? 'text-status-limited' : 'text-accent'
              )}
              aria-hidden="true"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink leading-snug">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-ink-subtle hover:text-ink transition-colors p-0.5 rounded cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
