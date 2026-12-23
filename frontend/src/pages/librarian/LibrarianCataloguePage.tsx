import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, Download, Edit3, FilePlus2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { TableSkeleton } from '@/components/common/States';
import { libraryApi } from '@/services/api';
import type { ApprovalStatus } from '@/types';
import { downloadCsv, formatAuthors, getBookAvailability } from '@/utils/bookUtils';

const PAGE_SIZE = 8;

export function LibrarianCataloguePage() {
  const { user, pushToast } = useApp();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'title' | 'year' | 'added'>('added');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const booksQuery = useQuery({
    queryKey: ['admin-books'],
    queryFn: () => libraryApi.getAllBooksAdmin(),
  });

  const bulkMutation = useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: ApprovalStatus }) =>
      libraryApi.bulkUpdateApproval(ids, status, user.name),
    onSuccess: (count, vars) => {
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['books'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({
        title: `Updated ${count} record${count === 1 ? '' : 's'} to ${vars.status.replace('_', ' ')}`,
        tone: 'success',
      });
    },
  });

  const books = booksQuery.data ?? [];
  const departments = useMemo(() => Array.from(new Set(books.map((b) => b.department))).sort(), [books]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books
      .filter((b) => {
        if (statusFilter !== 'all' && b.approvalStatus !== statusFilter) return false;
        if (deptFilter !== 'all' && b.department !== deptFilter) return false;
        if (!q) return true;
        return (
          b.title.toLowerCase().includes(q) ||
          b.isbn.includes(q.replace(/[-\s]/g, '')) ||
          b.authors.some((a) => a.toLowerCase().includes(q)) ||
          b.callNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'title') cmp = a.title.localeCompare(b.title);
        else if (sortBy === 'year') cmp = a.publicationYear - b.publicationYear;
        else cmp = a.addedAt.localeCompare(b.addedAt);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [books, search, statusFilter, deptFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const toggleAllVisible = () => {
    const visibleIds = paged.map((b) => b.id);
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(
      allSelected
        ? selectedIds.filter((id) => !visibleIds.includes(id))
        : Array.from(new Set([...selectedIds, ...visibleIds]))
    );
  };

  const handleExport = () => {
    const rows = filtered
      .filter((b) => selectedIds.length === 0 || selectedIds.includes(b.id))
      .map((b) => {
        const av = getBookAvailability(b);
        return {
          title: b.title,
          authors: b.authors.join('; '),
          isbn: b.isbn,
          department: b.department,
          year: b.publicationYear,
          copies_total: av.total,
          copies_available: av.available,
          status: b.approvalStatus,
        };
      });
    downloadCsv('aurelia-catalogue-export.csv', rows);
    pushToast({ title: `Exported ${rows.length} record(s) to CSV`, tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            Catalogue Management
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">Book Catalogue</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </Button>
          <Link to="/librarian/books/new">
            <Button size="sm">
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              Add Book
            </Button>
          </Link>
        </div>
      </header>

      {/* Filter toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by title, author, ISBN, or call number…"
            className="w-full h-9.5 pl-9 pr-3 rounded-[var(--radius-control)] border border-line-strong bg-surface text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by department"
          className="h-9.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm focus:outline-none focus:border-accent"
        >
          <option value="all">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by approval status"
          className="h-9.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm focus:outline-none focus:border-accent"
        >
          <option value="all">All statuses</option>
          <option value="approved">Approved</option>
          <option value="pending_review">Pending review</option>
          <option value="needs_metadata">Needs metadata</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-accent/30 bg-accent-soft px-4 py-2.5 text-sm">
          <span className="font-medium text-accent-ink">
            {selectedIds.length} record{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => bulkMutation.mutate({ ids: selectedIds, status: 'approved' })}
            >
              Approve & Publish
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => bulkMutation.mutate({ ids: selectedIds, status: 'archived' })}
            >
              Archive
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      {booksQuery.isLoading ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead>
              <tr className="border-b border-line bg-canvas/60 font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
                <th className="py-3 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all visible rows"
                    checked={paged.length > 0 && paged.every((b) => selectedIds.includes(b.id))}
                    onChange={toggleAllVisible}
                    className="accent-accent"
                  />
                </th>
                <th className="py-3 px-3 font-medium">
                  <button type="button" onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 hover:text-ink cursor-pointer">
                    Title / Author <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-medium">ISBN</th>
                <th className="py-3 px-3 font-medium">Department</th>
                <th className="py-3 px-3 font-medium">
                  <button type="button" onClick={() => toggleSort('year')} className="inline-flex items-center gap-1 hover:text-ink cursor-pointer">
                    Year <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-medium">Copies</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 pr-4 pl-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {paged.map((book) => {
                const avail = getBookAvailability(book);
                return (
                  <tr key={book.id} className="hover:bg-canvas/45">
                    <td className="py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${book.title}`}
                        checked={selectedIds.includes(book.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(book.id)
                              ? prev.filter((id) => id !== book.id)
                              : [...prev, book.id]
                          )
                        }
                        className="accent-accent"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <Link to={`/books/${book.id}`} className="font-serif text-[15.5px] font-medium text-ink hover:text-accent">
                        {book.title}
                      </Link>
                      <p className="text-xs text-ink-muted truncate max-w-[260px]">{formatAuthors(book.authors)}</p>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-ink-secondary tabular-nums">{book.isbn}</td>
                    <td className="py-3 px-3 text-xs text-ink-secondary">{book.department}</td>
                    <td className="py-3 px-3 font-mono text-xs text-ink-muted tabular-nums">{book.publicationYear}</td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums">
                      <span className="text-status-available">{avail.available}</span> / {avail.total}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        dot
                        tone={
                          book.approvalStatus === 'approved'
                            ? 'available'
                            : book.approvalStatus === 'needs_metadata'
                              ? 'unavailable'
                              : book.approvalStatus === 'archived'
                                ? 'neutral'
                                : 'limited'
                        }
                      >
                        {book.approvalStatus.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 pl-2 text-right">
                      <Link
                        to={`/librarian/books/${book.id}/edit`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <p className="tabular-nums">
          Showing {paged.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
