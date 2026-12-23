import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { libraryApi } from '@/services/api';
import type { CopyStatus } from '@/types';
import { formatCopyStatus } from '@/utils/bookUtils';

export function LibrarianInventoryPage() {
  const { user, pushToast } = useApp();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [addOpen, setAddOpen] = useState(false);

  const [newBookId, setNewBookId] = useState('');
  const [newBranch, setNewBranch] = useState('Central Reading Room');
  const [newFloor, setNewFloor] = useState('Floor 2');
  const [newSection, setNewSection] = useState('General Stacks');
  const [newShelf, setNewShelf] = useState('CRR-2G-08');

  const booksQuery = useQuery({
    queryKey: ['admin-books'],
    queryFn: () => libraryApi.getAllBooksAdmin(),
  });

  const updateCopyMutation = useMutation({
    mutationFn: ({ bookId, copyId, status }: { bookId: string; copyId: string; status: CopyStatus }) =>
      libraryApi.updateCopy(bookId, copyId, { status }, user.name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['books'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({ title: 'Copy status updated', tone: 'success' });
    },
  });

  const addCopyMutation = useMutation({
    mutationFn: () =>
      libraryApi.addCopy(
        newBookId,
        {
          campusBranch: newBranch,
          floor: newFloor,
          section: newSection,
          shelfCode: newShelf,
          status: 'available',
        },
        user.name
      ),
    onSuccess: () => {
      setAddOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['books'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({ title: 'New physical copy barcode issued', tone: 'success' });
    },
  });

  const books = booksQuery.data ?? [];

  const flatCopies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books
      .flatMap((book) =>
        book.copies.map((copy) => ({ book, copy }))
      )
      .filter(({ book, copy }) => {
        if (statusFilter !== 'all' && copy.status !== statusFilter) return false;
        if (!q) return true;
        return (
          copy.barcode.toLowerCase().includes(q) ||
          copy.shelfCode.toLowerCase().includes(q) ||
          book.title.toLowerCase().includes(q) ||
          copy.campusBranch.toLowerCase().includes(q)
        );
      });
  }, [books, search, statusFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            Copy-Level Holdings
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
            Inventory Management
          </h1>
        </div>
        <Button
          size="sm"
          onClick={() => {
            if (!newBookId && books[0]) setNewBookId(books[0].id);
            setAddOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Physical Copy
        </Button>
      </header>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search barcode, shelf code, title, or branch…"
            className="w-full h-9.5 pl-9 pr-3 rounded-[var(--radius-control)] border border-line-strong bg-surface text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter copy status"
          className="h-9.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm focus:outline-none focus:border-accent"
        >
          <option value="all">All statuses</option>
          <option value="available">Available</option>
          <option value="checked_out">Checked out</option>
          <option value="reserved">Reserved</option>
          <option value="in_repair">In repair</option>
          <option value="lost">Lost</option>
        </select>
      </div>

      <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
        <table className="w-full text-left text-sm min-w-[740px]">
          <thead>
            <tr className="border-b border-line bg-canvas/60 font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
              <th className="py-3 px-4 font-medium">Barcode</th>
              <th className="py-3 px-4 font-medium">Volume</th>
              <th className="py-3 px-4 font-medium">Location / Shelf</th>
              <th className="py-3 px-4 font-medium">Last Scanned</th>
              <th className="py-3 px-4 font-medium">Status Control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {flatCopies.map(({ book, copy }) => (
              <tr key={copy.id} className="hover:bg-canvas/45">
                <td className="py-3 px-4 font-mono text-xs text-ink tabular-nums">{copy.barcode}</td>
                <td className="py-3 px-4">
                  <p className="font-serif text-[15px] font-medium text-ink">{book.title}</p>
                  <p className="font-mono text-[10.5px] text-ink-muted">{book.callNumber}</p>
                </td>
                <td className="py-3 px-4">
                  <p className="text-xs text-ink">{copy.campusBranch}</p>
                  <p className="font-mono text-[11px] text-ink-muted">{copy.shelfCode}</p>
                </td>
                <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">
                  {copy.lastScannedAt}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <Badge
                      dot
                      tone={
                        copy.status === 'available'
                          ? 'available'
                          : copy.status === 'reserved'
                            ? 'limited'
                            : 'unavailable'
                      }
                    >
                      {formatCopyStatus(copy.status)}
                    </Badge>
                    <select
                      aria-label={`Change status for ${copy.barcode}`}
                      value={copy.status}
                      onChange={(e) =>
                        updateCopyMutation.mutate({
                          bookId: book.id,
                          copyId: copy.id,
                          status: e.target.value as CopyStatus,
                        })
                      }
                      className="h-8 rounded-[var(--radius-control)] border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-accent"
                    >
                      <option value="available">Available</option>
                      <option value="checked_out">Checked out</option>
                      <option value="reserved">Reserved</option>
                      <option value="in_repair">In repair</option>
                      <option value="lost">Lost</option>
                    </select>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Assign New Physical Copy">
        <div className="space-y-4">
          <div>
            <label htmlFor="inv-book" className="block text-xs font-medium text-ink mb-1">Catalogue Title</label>
            <select
              id="inv-book"
              value={newBookId}
              onChange={(e) => setNewBookId(e.target.value)}
              className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>{b.title}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-branch" className="block text-xs font-medium text-ink mb-1">Branch</label>
              <select
                id="inv-branch"
                value={newBranch}
                onChange={(e) => setNewBranch(e.target.value)}
                className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm"
              >
                <option value="Central Reading Room">Central Reading Room</option>
                <option value="Engineering & Computing Wing">Engineering & Computing Wing</option>
                <option value="Science Annex">Science Annex</option>
                <option value="Humanities Archive">Humanities Archive</option>
              </select>
            </div>
            <div>
              <label htmlFor="inv-floor" className="block text-xs font-medium text-ink mb-1">Floor</label>
              <input id="inv-floor" value={newFloor} onChange={(e) => setNewFloor(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-sec" className="block text-xs font-medium text-ink mb-1">Section</label>
              <input id="inv-sec" value={newSection} onChange={(e) => setNewSection(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="inv-shelf" className="block text-xs font-medium text-ink mb-1">Shelf Code</label>
              <input id="inv-shelf" value={newShelf} onChange={(e) => setNewShelf(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => addCopyMutation.mutate()} disabled={!newBookId || addCopyMutation.isPending}>
              Issue Barcode & Shelve
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
