import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { libraryApi } from '@/services/api';
import { downloadCsv, formatRelativeDate } from '@/utils/bookUtils';

export function AdminAuditPage() {
  const { pushToast } = useApp();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const auditQuery = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => libraryApi.getAuditLogs(),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (auditQuery.data ?? []).filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.actor.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q)
      );
    });
  }, [auditQuery.data, search, category]);

  const exportLogs = () => {
    downloadCsv(
      'aurelia-audit-report.csv',
      filtered.map((l) => ({
        timestamp: l.timestamp,
        actor: l.actor,
        role: l.actorRole,
        category: l.category,
        action: l.action,
        target: l.target,
        detail: l.detail,
      }))
    );
    pushToast({ title: `Exported ${filtered.length} audit entry(s)`, tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            Accountability Ledger
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">Audit Reports</h1>
        </div>
        <Button variant="outline" size="sm" onClick={exportLogs}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV
        </Button>
      </header>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by actor, action, target, or detail…"
            className="w-full h-9.5 pl-9 pr-3 rounded-[var(--radius-control)] border border-line-strong bg-surface text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter audit category"
          className="h-9.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm"
        >
          <option value="all">All categories</option>
          <option value="catalogue">Catalogue</option>
          <option value="inventory">Inventory</option>
          <option value="hold">Holds</option>
          <option value="access">Access</option>
          <option value="import">Imports</option>
          <option value="system">System</option>
        </select>
      </div>

      <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
        <table className="w-full text-left text-sm min-w-[760px]">
          <thead>
            <tr className="border-b border-line bg-canvas/60 font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
              <th className="py-3 px-4 font-medium">Date</th>
              <th className="py-3 px-4 font-medium">Actor</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium">Action & Target</th>
              <th className="py-3 px-4 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {filtered.map((entry) => (
              <tr key={entry.id} className="hover:bg-canvas/45">
                <td className="py-3 px-4 font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                  {formatRelativeDate(entry.timestamp)}
                </td>
                <td className="py-3 px-4">
                  <p className="font-medium text-ink">{entry.actor}</p>
                  <p className="font-mono text-[10px] uppercase text-ink-muted">{entry.actorRole}</p>
                </td>
                <td className="py-3 px-4">
                  <Badge>{entry.category}</Badge>
                </td>
                <td className="py-3 px-4">
                  <p className="font-medium text-ink">{entry.action}</p>
                  <p className="text-xs text-ink-secondary">{entry.target}</p>
                </td>
                <td className="py-3 px-4 text-xs text-ink-muted max-w-xs">{entry.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
