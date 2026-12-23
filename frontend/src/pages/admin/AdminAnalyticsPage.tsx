import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/common/Badge';
import { libraryApi } from '@/services/api';
import { getBookAvailability } from '@/utils/bookUtils';

const PIE_COLORS = ['#1E6B47', '#8E5B13', '#8F2D2A', '#234E70'];

export function AdminAnalyticsPage() {
  const booksQuery = useQuery({ queryKey: ['admin-books'], queryFn: () => libraryApi.getAllBooksAdmin() });
  const usersQuery = useQuery({ queryKey: ['users'], queryFn: () => libraryApi.getUsers() });

  const books = booksQuery.data ?? [];
  const users = usersQuery.data ?? [];

  const availabilityData = useMemo(() => {
    let available = 0;
    let reserved = 0;
    let checkedOut = 0;
    let repairOrLost = 0;
    for (const book of books) {
      const av = getBookAvailability(book);
      available += av.available;
      reserved += av.reserved;
      checkedOut += av.checkedOut;
      repairOrLost += av.inRepair + av.lost;
    }
    return [
      { name: 'Available', value: available },
      { name: 'Reserved', value: reserved },
      { name: 'Checked out', value: checkedOut },
      { name: 'Repair / Lost', value: repairOrLost },
    ].filter((d) => d.value > 0);
  }, [books]);

  const yearDistribution = useMemo(() => {
    const buckets: Record<string, number> = {
      'Pre-2005': 0,
      '2005–2014': 0,
      '2015–2019': 0,
      '2020–2022': 0,
      '2023+': 0,
    };
    for (const b of books) {
      if (b.publicationYear < 2005) buckets['Pre-2005'] += 1;
      else if (b.publicationYear < 2015) buckets['2005–2014'] += 1;
      else if (b.publicationYear < 2020) buckets['2015–2019'] += 1;
      else if (b.publicationYear < 2023) buckets['2020–2022'] += 1;
      else buckets['2023+'] += 1;
    }
    return Object.entries(buckets).map(([era, count]) => ({ era, count }));
  }, [books]);

  const roleBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of users) {
      counts.set(u.role, (counts.get(u.role) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([role, count]) => ({
      role: role.charAt(0).toUpperCase() + role.slice(1),
      count,
    }));
  }, [users]);

  return (
    <div className="space-y-8">
      <header className="border-b border-line pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            Collection Telemetry · No Fabricated Traffic Metrics
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
            System Analytics
          </h1>
        </div>
        <Badge tone="limited" dot>Computed from Demo Store</Badge>
      </header>

      <p className="text-sm text-ink-muted max-w-2xl">
        Every chart below is computed strictly from the current in-memory catalogue and user records.
        External search telemetry and historical circulation logs will populate once connected to a production analytics endpoint.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-[var(--radius-panel)] border border-line bg-surface p-6 shadow-paper-sm">
          <h2 className="font-serif text-xl font-medium text-ink mb-1">Physical Copy Status Breakdown</h2>
          <p className="text-xs text-ink-muted mb-4">Current inventory state across all branches</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={availabilityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={2}
                >
                  {availabilityData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-ink-secondary pt-2">
            {availabilityData.map((entry, idx) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                {entry.name}: <strong className="tabular-nums text-ink">{entry.value}</strong>
              </span>
            ))}
          </div>
        </section>

        <section className="rounded-[var(--radius-panel)] border border-line bg-surface p-6 shadow-paper-sm">
          <h2 className="font-serif text-xl font-medium text-ink mb-1">Publication Year Distribution</h2>
          <p className="text-xs text-ink-muted mb-4">Recency of indexed catalogue editions</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearDistribution} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD2" vertical={false} />
                <XAxis dataKey="era" tick={{ fontSize: 11, fill: '#667182' }} axisLine={{ stroke: '#E2DDD2' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#667182' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#1B4D54" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-2 rounded-[var(--radius-panel)] border border-line bg-surface p-6 shadow-paper-sm">
          <h2 className="font-serif text-xl font-medium text-ink mb-1">Directory Accounts by Role</h2>
          <p className="text-xs text-ink-muted mb-4">Active and invited accounts in demo directory</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleBreakdown} layout="vertical" margin={{ top: 4, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD2" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#667182' }} axisLine={{ stroke: '#E2DDD2' }} tickLine={false} />
                <YAxis type="category" dataKey="role" tick={{ fontSize: 12, fill: '#141B26' }} axisLine={false} tickLine={false} width={84} />
                <Tooltip />
                <Bar dataKey="count" fill="#31423A" radius={[0, 3, 3, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
