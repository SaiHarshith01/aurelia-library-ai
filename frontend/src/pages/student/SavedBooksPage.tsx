import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Calendar, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { BookCover } from '@/components/books/BookCover';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/States';
import { libraryApi } from '@/services/api';
import { formatAuthors, getBookAvailability } from '@/utils/bookUtils';

export function SavedBooksPage() {
  const { pushToast } = useApp();
  const queryClient = useQueryClient();

  const savedQuery = useQuery({
    queryKey: ['saved-books'],
    queryFn: () => libraryApi.getSavedBooks(),
  });

  const holdsQuery = useQuery({
    queryKey: ['holds'],
    queryFn: () => libraryApi.getHolds(),
  });

  const removeMutation = useMutation({
    mutationFn: (bookId: string) => libraryApi.toggleSavedBook(bookId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-books'] });
      pushToast({ title: 'Removed from reading list', tone: 'info' });
    },
  });

  const saved = savedQuery.data ?? [];
  const holds = holdsQuery.data ?? [];

  return (
    <div className="mx-auto max-w-[1140px] px-4 sm:px-6 lg:px-8 py-10">
      <div className="border-b border-line pb-6 mb-8">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-accent">
          Personal Archive
        </p>
        <h1 className="mt-1 font-serif text-[34px] font-medium tracking-[-0.02em] text-ink">
          Reading List & Holds
        </h1>
      </div>

      <section className="mb-14">
        <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-ink mb-4">
          <Bookmark className="h-4 w-4 text-accent" aria-hidden="true" />
          Saved Volumes ({saved.length})
        </h2>

        {saved.length === 0 ? (
          <EmptyState
            title="Your reading list is empty"
            description="Save books from the catalogue or AI Discovery Assistant to compare shelf availability later."
            action={
              <Link to="/search">
                <Button size="sm">Browse catalogue</Button>
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-line border-y border-line">
            {saved.map((book) => {
              const avail = getBookAvailability(book);
              return (
                <div key={book.id} className="flex flex-col sm:flex-row sm:items-center gap-5 py-5">
                  <Link to={`/books/${book.id}`} className="w-16 shrink-0">
                    <BookCover book={book} size="xs" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10.5px] text-ink-muted">
                      {book.department} · {book.callNumber}
                    </p>
                    <Link
                      to={`/books/${book.id}`}
                      className="font-serif text-xl font-medium text-ink hover:text-accent transition-colors"
                    >
                      {book.title}
                    </Link>
                    <p className="text-sm text-ink-secondary">{formatAuthors(book.authors)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <Badge tone={avail.tone} dot>{avail.label}</Badge>
                      <span className="text-xs text-ink-muted">{avail.primaryLocation}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link to={`/books/${book.id}`}>
                      <Button variant="outline" size="sm">Details</Button>
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeMutation.mutate(book.id)}
                      className="p-2 rounded-[var(--radius-control)] text-ink-muted hover:text-status-unavailable hover:bg-status-unavailable-bg transition-colors cursor-pointer"
                      aria-label={`Remove ${book.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-ink mb-4">
          <Calendar className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          Active Reserve Holds (Demo Queue)
        </h2>

        <div className="rounded-[var(--radius-panel)] border border-line bg-surface divide-y divide-line overflow-hidden">
          {holds.length === 0 ? (
            <p className="p-6 text-sm text-ink-muted">No active reserve holds.</p>
          ) : (
            holds.map((hold) => (
              <div key={hold.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div>
                  <Link
                    to={`/books/${hold.bookId}`}
                    className="font-serif text-lg font-medium text-ink hover:text-accent"
                  >
                    {hold.bookTitle}
                  </Link>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Pickup: {hold.pickupBranch} · Requested {hold.requestedAt}
                  </p>
                </div>
                <Badge tone={hold.status === 'ready' ? 'available' : 'limited'} dot>
                  {hold.status === 'ready' ? 'Ready for pickup' : 'Pending'}
                </Badge>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
