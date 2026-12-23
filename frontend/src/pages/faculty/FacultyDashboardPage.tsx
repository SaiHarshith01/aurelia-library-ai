import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Bookmark, BookOpen, Compass, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { BookListRow } from '@/components/books/BookCard';
import { BookCover } from '@/components/books/BookCover';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { IntelligentSearchBar } from '@/components/search/IntelligentSearchBar';
import { libraryApi } from '@/services/api';
import { formatAuthors, getBookAvailability } from '@/utils/bookUtils';
import { cn } from '@/utils/cn';

export function FacultyDashboardPage() {
  const { pushToast } = useApp();
  const queryClient = useQueryClient();
  const [activeDept, setActiveDept] = useState<string>('All Departments');

  const booksQuery = useQuery({
    queryKey: ['books'],
    queryFn: () => libraryApi.getBooks(false),
  });

  const listsQuery = useQuery({
    queryKey: ['reading-lists'],
    queryFn: () => libraryApi.getReadingLists(),
  });

  const savedQuery = useQuery({
    queryKey: ['saved-books'],
    queryFn: () => libraryApi.getSavedBooks(),
  });

  const toggleSaveMutation = useMutation({
    mutationFn: (bookId: string) => libraryApi.toggleSavedBook(bookId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['saved-books'] });
      pushToast({
        title: res.saved ? 'Added to faculty saved resources' : 'Removed from saved resources',
        tone: 'success',
      });
    },
  });

  const books = booksQuery.data ?? [];
  const savedIds = useMemo(() => new Set((savedQuery.data ?? []).map((b) => b.id)), [savedQuery.data]);
  const departments = useMemo(
    () => ['All Departments', ...Array.from(new Set(books.map((b) => b.department))).sort()],
    [books]
  );

  const researchTitles = useMemo(
    () =>
      books.filter((b) => {
        const matchesDept = activeDept === 'All Departments' || b.department === activeDept;
        return matchesDept && (b.category === 'Monograph' || b.category === 'Research Handbook' || b.category === 'Reference' || b.level === 'Graduate' || b.level === 'Advanced');
      }),
    [books, activeDept]
  );

  const recentAcademic = useMemo(
    () => [...books].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, 5),
    [books]
  );

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Research Header — denser editorial desk */}
      <section className="border-b border-line pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-accent">
              Faculty Research & Reserves Portal
            </p>
            <h1 className="mt-2 font-serif text-[34px] sm:text-[42px] font-medium tracking-[-0.025em] leading-[1.08] text-ink">
              Academic Discovery & Course Reserves
            </h1>
            <p className="mt-3 text-[15px] text-ink-secondary max-w-2xl leading-relaxed">
              Curate syllabus reading lists, inspect graduate monographs and research handbooks by
              department, and verify multi-copy reserve availability before term start.
            </p>
          </div>
          <div className="lg:col-span-5">
            <IntelligentSearchBar variant="compact" />
          </div>
        </div>
      </section>

      {/* Course Reading Lists / Reserves */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
              Spring 2027 Term
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-medium text-ink flex items-center gap-2">
              <Layers className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
              Active Course Reading Lists
            </h2>
          </div>
          <Link to="/assistant" className="text-xs font-medium text-accent hover:text-accent-hover">
            Ask AI to expand a syllabus →
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {(listsQuery.data ?? []).map((list) => {
            const listBooks = list.bookIds
              .map((id) => books.find((b) => b.id === id))
              .filter((b): b is NonNullable<typeof b> => Boolean(b));
            const availSum = listBooks.reduce((acc, b) => acc + getBookAvailability(b).available, 0);

            return (
              <article
                key={list.id}
                className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 flex flex-col justify-between shadow-paper-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-[11px] font-medium text-accent">
                      {list.courseCode}
                    </span>
                    <Badge tone="neutral">{list.enrolledCount} enrolled</Badge>
                  </div>
                  <h3 className="font-serif text-xl font-medium text-ink leading-snug">
                    {list.courseTitle}
                  </h3>
                  <p className="mt-1 text-xs text-ink-muted">{list.department}</p>
                  <p className="mt-3 text-xs text-ink-secondary leading-relaxed">{list.notes}</p>
                  <div className="mt-4 flex -space-x-2">
                    {listBooks.slice(0, 4).map((b) => (
                      <Link key={b.id} to={`/books/${b.id}`} className="w-12 shrink-0 rounded-[2px] ring-2 ring-surface hover:-translate-y-0.5 transition-transform">
                        <BookCover book={b} size="xs" />
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-line flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums text-ink-muted">
                    {listBooks.length} titles · <span className="text-status-available">{availSum} on shelf</span>
                  </span>
                  <Link
                    to={`/search?department=${encodeURIComponent(list.department)}`}
                    className="font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1"
                  >
                    Inspect <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Department-based Research Collections */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-4 mb-6">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
              Scholarly Holdings
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-medium text-ink flex items-center gap-2">
              <Compass className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
              Monographs & Research References
            </h2>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {departments.slice(0, 6).map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setActiveDept(dept)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors',
                  activeDept === dept
                    ? 'bg-ink text-white'
                    : 'border border-line bg-surface text-ink-secondary hover:text-ink'
                )}
              >
                {dept}
              </button>
            ))}
          </div>
        </div>

        {researchTitles.length === 0 ? (
          <p className="text-sm text-ink-muted py-8">
            No advanced monographs indexed under {activeDept} yet.
          </p>
        ) : (
          <div>
            {researchTitles.map((book) => (
              <BookListRow
                key={book.id}
                book={book}
                saved={savedIds.has(book.id)}
                onToggleSave={(id) => toggleSaveMutation.mutate(id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Added & Saved Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 border-t border-line">
        <div className="lg:col-span-7">
          <h2 className="font-serif text-xl font-medium text-ink flex items-center gap-2 mb-4">
            <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
            Recently Acquired Academic Resources
          </h2>
          <div className="rounded-[var(--radius-panel)] border border-line bg-surface divide-y divide-line overflow-hidden">
            {recentAcademic.map((book) => (
              <Link
                key={book.id}
                to={`/books/${book.id}`}
                className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-canvas transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-serif text-base font-medium text-ink truncate">{book.title}</p>
                  <p className="text-xs text-ink-muted truncate">
                    {formatAuthors(book.authors)} · {book.department}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-ink-muted tabular-nums shrink-0">
                  {book.addedAt}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-medium text-ink flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-accent" aria-hidden="true" />
              Saved Resources ({savedQuery.data?.length ?? 0})
            </h2>
            <Link to="/saved">
              <Button variant="outline" size="sm">Open list</Button>
            </Link>
          </div>
          <div className="rounded-[var(--radius-panel)] border border-line bg-surface divide-y divide-line overflow-hidden">
            {(savedQuery.data ?? []).length === 0 ? (
              <p className="p-5 text-sm text-ink-muted">No saved resources yet.</p>
            ) : (
              (savedQuery.data ?? []).slice(0, 4).map((book) => (
                <Link
                  key={book.id}
                  to={`/books/${book.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-canvas transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-serif text-[15px] text-ink truncate">{book.title}</p>
                    <p className="text-xs text-ink-muted truncate">{book.callNumber}</p>
                  </div>
                  <Badge tone={getBookAvailability(book).tone} dot>
                    {getBookAvailability(book).available}
                  </Badge>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
