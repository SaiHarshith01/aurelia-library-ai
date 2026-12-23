import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, FilePlus2, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { TableSkeleton } from '@/components/common/States';
import { libraryApi } from '@/services/api';
import { formatAuthors, getBookAvailability } from '@/utils/bookUtils';

export function LibrarianOverviewPage() {
  const booksQuery = useQuery({
    queryKey: ['admin-books'],
    queryFn: () => libraryApi.getAllBooksAdmin(),
  });

  const books = booksQuery.data ?? [];

  const metrics = useMemo(() => {
    let totalCopies = 0;
    let availableCopies = 0;
    let unavailableCopies = 0;
    let pendingApprovals = 0;

    for (const book of books) {
      const avail = getBookAvailability(book);
      totalCopies += avail.total;
      availableCopies += avail.available;
      unavailableCopies += avail.total - avail.available;
      if (book.approvalStatus === 'pending_review' || book.approvalStatus === 'needs_metadata') {
        pendingApprovals += 1;
      }
    }

    return {
      totalTitles: books.length,
      totalCopies,
      availableCopies,
      unavailableCopies,
      pendingApprovals,
    };
  }, [books]);

  const recentAdded = useMemo(
    () => [...books].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, 6),
    [books]
  );

  const attentionItems = useMemo(
    () =>
      books
        .filter((b) => b.approvalStatus === 'needs_metadata' || b.approvalStatus === 'pending_review')
        .slice(0, 4),
    [books]
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            Operations Summary · Demo Dataset
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium tracking-[-0.02em] text-ink">
            Librarian Overview
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/librarian/import">
            <Button variant="outline" size="sm">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Bulk Import
            </Button>
          </Link>
          <Link to="/librarian/books/new">
            <Button size="sm">
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              Add New Book
            </Button>
          </Link>
        </div>
      </header>

      {/* Metrics row derived live from catalogue records */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Titles', value: metrics.totalTitles, tone: 'text-ink' },
          { label: 'Physical Copies', value: metrics.totalCopies, tone: 'text-ink' },
          { label: 'Available Copies', value: metrics.availableCopies, tone: 'text-status-available' },
          { label: 'Unavailable Copies', value: metrics.unavailableCopies, tone: 'text-status-unavailable' },
          { label: 'Pending Approvals', value: metrics.pendingApprovals, tone: 'text-status-limited' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[var(--radius-panel)] border border-line bg-surface p-4 shadow-paper-sm"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
              {kpi.label}
            </p>
            <p className={`mt-2 font-serif text-3xl font-medium tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recently Added */}
        <section className="lg:col-span-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-xl font-medium text-ink">Recently Added Titles</h2>
            <Link to="/librarian/catalogue" className="text-xs font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1">
              Full catalogue <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {booksQuery.isLoading ? (
            <TableSkeleton rows={5} />
          ) : (
            <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
              <table className="w-full text-left text-sm min-w-[540px]">
                <thead>
                  <tr className="border-b border-line font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted bg-canvas/60">
                    <th className="py-3 px-4 font-medium">Title / Author</th>
                    <th className="py-3 px-4 font-medium">Department</th>
                    <th className="py-3 px-4 font-medium">Added</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {recentAdded.map((book) => (
                    <tr key={book.id} className="hover:bg-canvas/50">
                      <td className="py-3 px-4">
                        <Link
                          to={`/librarian/books/${book.id}/edit`}
                          className="font-serif text-[15.5px] font-medium text-ink hover:text-accent"
                        >
                          {book.title}
                        </Link>
                        <p className="text-xs text-ink-muted truncate max-w-[260px]">
                          {formatAuthors(book.authors)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-secondary">{book.department}</td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">
                        {book.addedAt}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          tone={
                            book.approvalStatus === 'approved'
                              ? 'available'
                              : book.approvalStatus === 'needs_metadata'
                                ? 'unavailable'
                                : 'limited'
                          }
                          dot
                        >
                          {book.approvalStatus.replace('_', ' ')}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Attention Queue */}
        <section className="lg:col-span-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-xl font-medium text-ink flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-status-limited" aria-hidden="true" />
              Needs Review
            </h2>
            <Link to="/librarian/validation" className="text-xs font-medium text-accent hover:text-accent-hover">
              Open queue
            </Link>
          </div>

          <div className="rounded-[var(--radius-panel)] border border-line bg-surface divide-y divide-line shadow-paper-sm">
            {attentionItems.length === 0 ? (
              <p className="p-5 text-sm text-ink-muted">All catalogue records are verified.</p>
            ) : (
              attentionItems.map((book) => (
                <div key={book.id} className="p-4 space-y-1.5">
                  <Link
                    to={`/librarian/books/${book.id}/edit`}
                    className="font-serif text-base font-medium text-ink hover:text-accent block"
                  >
                    {book.title}
                  </Link>
                  <p className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                    ISBN {book.isbn} · {book.processingStage}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {book.metadataIssues[0] ?? 'Awaiting librarian publication sign-off.'}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
