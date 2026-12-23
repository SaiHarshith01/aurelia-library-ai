import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Info } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/common/Button';
import { libraryApi } from '@/services/api';
import type { SystemConfig } from '@/types';

export function AdminSettingsPage() {
  const { user, pushToast } = useApp();
  const queryClient = useQueryClient();

  const configQuery = useQuery({
    queryKey: ['system-config'],
    queryFn: () => libraryApi.getSystemConfig(),
  });

  const [draft, setDraft] = useState<SystemConfig | null>(null);

  useEffect(() => {
    if (configQuery.data) setDraft(configQuery.data);
  }, [configQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (next: SystemConfig) => libraryApi.updateSystemConfig(next, user.name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-config'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({ title: 'System configuration updated (demo store)', tone: 'success' });
    },
  });

  if (!draft) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(draft);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <header className="border-b border-line pb-5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
          Policies & Integration
        </p>
        <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
          System Configuration
        </h1>
      </header>

      <div className="rounded-[var(--radius-panel)] border border-status-limited/25 bg-status-limited-bg/50 px-4 py-3 flex items-start gap-2.5 text-xs text-ink-secondary">
        <Info className="h-4 w-4 text-status-limited shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Development Isolation:</strong> No production backend endpoint or secret API key is configured.
          Changes here update the in-memory mock service policy for the current browser session only.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-[var(--radius-panel)] border border-line bg-surface p-6 sm:p-8 space-y-7 shadow-paper-sm">
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-medium text-ink border-b border-line pb-2">
            Circulation & Loan Rules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-medium text-ink space-y-1.5 block">
              <span>Student loan duration (days)</span>
              <input
                type="number"
                min={1}
                max={90}
                value={draft.defaultLoanDaysStudent}
                onChange={(e) => setDraft({ ...draft, defaultLoanDaysStudent: Number(e.target.value) })}
                className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-ink space-y-1.5 block">
              <span>Faculty loan duration (days)</span>
              <input
                type="number"
                min={1}
                max={180}
                value={draft.defaultLoanDaysFaculty}
                onChange={(e) => setDraft({ ...draft, defaultLoanDaysFaculty: Number(e.target.value) })}
                className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-ink space-y-1.5 block">
              <span>Maximum renewals per loan</span>
              <input
                type="number"
                min={0}
                max={10}
                value={draft.maxRenewals}
                onChange={(e) => setDraft({ ...draft, maxRenewals: Number(e.target.value) })}
                className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-ink space-y-1.5 block">
              <span>Hold pickup window (hours)</span>
              <input
                type="number"
                min={12}
                max={168}
                value={draft.holdExpiryHours}
                onChange={(e) => setDraft({ ...draft, holdExpiryHours: Number(e.target.value) })}
                className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm tabular-nums"
              />
            </label>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-serif text-xl font-medium text-ink border-b border-line pb-2">
            AI Grounding & Hybrid Search Ranking
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-medium text-ink space-y-1.5 block">
              <span>Semantic weight ({draft.semanticSearchWeight.toFixed(2)})</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={draft.semanticSearchWeight}
                onChange={(e) => {
                  const semantic = Number(e.target.value);
                  setDraft({
                    ...draft,
                    semanticSearchWeight: semantic,
                    keywordSearchWeight: Math.round((1 - semantic) * 100) / 100,
                  });
                }}
                className="w-full accent-accent"
              />
            </label>
            <label className="text-xs font-medium text-ink space-y-1.5 block">
              <span>Max AI recommendations per reply</span>
              <input
                type="number"
                min={1}
                max={8}
                value={draft.aiMaxRecommendations}
                onChange={(e) => setDraft({ ...draft, aiMaxRecommendations: Number(e.target.value) })}
                className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="space-y-2.5 pt-1 text-sm text-ink-secondary">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.aiGroundingStrict}
                onChange={(e) => setDraft({ ...draft, aiGroundingStrict: e.target.checked })}
                className="accent-accent"
              />
              <span>Strict catalogue grounding (never output books outside indexed holdings)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.requireIsbnValidation}
                onChange={(e) => setDraft({ ...draft, requireIsbnValidation: e.target.checked })}
                className="accent-accent"
              />
              <span>Require ISBN-10 / ISBN-13 checksum validation on intake</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.autoFlagMissingAbstract}
                onChange={(e) => setDraft({ ...draft, autoFlagMissingAbstract: e.target.checked })}
                className="accent-accent"
              />
              <span>Automatically route records with empty abstracts to Validation Queue</span>
            </label>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-medium text-ink border-b border-line pb-2">
            Backend Service Binding
          </h2>
          <p className="font-mono text-xs text-ink-muted bg-canvas rounded-[var(--radius-control)] border border-line px-3 py-2.5">
            {draft.apiBaseUrl}
          </p>
        </section>

        <div className="pt-3 border-t border-line flex justify-end">
          <Button type="submit" disabled={saveMutation.isPending}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Save Policy Settings
          </Button>
        </div>
      </form>
    </div>
  );
}
