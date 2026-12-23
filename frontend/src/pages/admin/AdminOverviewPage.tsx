import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/common/Badge';
import { libraryApi } from '@/services/api';
import { formatRelativeDate, getBookAvailability } from '@/utils/bookUtils';

export function AdminOverviewPage() {
  const booksQuery = useQuery({ queryKey: ['admin-books'], queryFn: () => libraryApi.getAllBooksAdmin() });
  const usersQuery = useQuery({ queryKey: ['users'], queryFn: () => libraryApi.getUsers() });
  const deptsQuery = useQuery({ queryKey: ['departments'], queryFn: () => libraryApi.getDepartments() });
  const auditQuery = useQuery({ queryKey: ['audit-logs'], queryFn: () => libraryApi.getAuditLogs() });

  const books = booksQuery.data ?? [];
  const users = usersQuery.data ?? [];
  const departments = deptsQuery.data ?? [];
  const logs = auditQuery.data ?? [];

  const copyTotals = useMemo(() => {
    let total = 0;
    let available = 0;
    for (const book of books) {
      const av = getBookAvailability(book);
      total += av.total;
      available += av.available;
    }
    return { total, available };
  }, [books]);

  const deptChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of books) {
      map.set(b.departmentCode, (map.get(b.departmentCode) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([code, titles]) => ({ code, titles }))
      .sort((a, b) => b.titles - a.titles);
  }, [books]);

  return (
    <div className="space-y-8">
      <header className="border-b border-line pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            System Governance · Derived from Demo Dataset
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
            Administrator Overview
          </h1>
        </div>
        <Badge tone="limited" dot>Mock Service Active</Badge>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Users', value: users.filter((u) => u.status === 'active').length },
          { label: 'Departments', value: departments.length },
          { label: 'Catalogue Titles', value: books.length },
          { label: 'Copies Available / Total', value: `${copyTotals.available} / ${copyTotals.total}` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-paper-sm"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
              {kpi.label}
            </p>
            <p className="mt-2 font-serif text-3xl font-medium tabular-nums text-ink">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-paper-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-xl font-medium text-ink">Titles by Department</h2>
              <p className="text-xs text-ink-muted">Live count from the active demo catalogue array</p>
            </div>
            <Link to="/admin/analytics" className="text-xs font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1">
              Full analytics <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD2" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#667182' }} axisLine={{ stroke: '#E2DDD2' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#667182' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FCFBFA',
                    border: '1px solid #E2DDD2',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="titles" fill="#1B4D54" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-paper-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-medium text-ink">Recent Audit Events</h2>
            <Link to="/admin/audit" className="text-xs font-medium text-accent hover:text-accent-hover">
              View all
            </Link>
          </div>
          <ul className="divide-y divide-line/70">
            {logs.slice(0, 5).map((log) => (
              <li key={log.id} className="py-3">
                <p className="text-sm font-medium text-ink">{log.action}</p>
                <p className="text-xs text-ink-secondary truncate">{log.target}</p>
                <p className="font-mono text-[10.5px] text-ink-muted mt-0.5">
                  {log.actor} · {formatRelativeDate(log.timestamp)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
