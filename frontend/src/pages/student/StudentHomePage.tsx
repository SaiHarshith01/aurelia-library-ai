import { useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import gsap from 'gsap';
import { ArrowRight, Bookmark, Clock, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { BookCard } from '@/components/books/BookCard';
import { BookCover } from '@/components/books/BookCover';
import { BookGridSkeleton, ErrorState } from '@/components/common/States';
import { WordRevealHeading } from '@/components/common/WordRevealHeading';
import { IntelligentSearchBar } from '@/components/search/IntelligentSearchBar';
import { useOffscreenPause } from '@/hooks/useMotion';
import { libraryApi } from '@/services/api';
import { formatAuthors, getBookAvailability } from '@/utils/bookUtils';

const EXAMPLE_QUERIES = [
  'Beginner-friendly machine learning with practical Python examples',
  'Database normalization, indexing and transactions',
  'Linear algebra with SVD for data science',
  'Distributed systems storage engines',
];

export function StudentHomePage() {
  const { user, pushToast } = useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const heroRef = useRef<HTMLElement | null>(null);
  const recentSectionRef = useOffscreenPause<HTMLElement>();

  const booksQuery = useQuery({
    queryKey: ['books'],
    queryFn: () => libraryApi.getBooks(false),
  });

  const savedQuery = useQuery({
    queryKey: ['saved-books'],
    queryFn: () => libraryApi.getSavedBooks(),
  });

  const recentQuery = useQuery({
    queryKey: ['recent-books'],
    queryFn: () => libraryApi.getRecentlyViewedBooks(),
  });

  const toggleSaveMutation = useMutation({
    mutationFn: (bookId: string) => libraryApi.toggleSavedBook(bookId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['saved-books'] });
      pushToast({
        title: result.saved ? 'Saved to reading list' : 'Removed from reading list',
        tone: 'success',
      });
    },
  });

  // Restrained GSAP hero entrance choreography (respects prefers-reduced-motion)
  useEffect(() => {
    const root = heroRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-hero-stagger]', {
        y: 14,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, root);

    return () => ctx.revert();
  }, []);

  const books = booksQuery.data ?? [];
  const savedIds = useMemo(
    () => new Set((savedQuery.data ?? []).map((b) => b.id)),
    [savedQuery.data]
  );

  const popularBooks = useMemo(
    () => [...books].sort((a, b) => b.popularityScore - a.popularityScore).slice(0, 4),
    [books]
  );

  const recentlyAdded = useMemo(
    () => [...books].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, 4),
    [books]
  );

  const recommendedBooks = useMemo(
    () =>
      books
        .filter((b) => b.department === 'Computer Science' || b.department === 'Data Science & AI')
        .slice(0, 4),
    [books]
  );

  const departmentIndex = useMemo(() => {
    const map = new Map<string, { code: string; count: number; available: number }>();
    for (const book of books) {
      const current = map.get(book.department) ?? { code: book.departmentCode, count: 0, available: 0 };
      current.count += 1;
      current.available += getBookAvailability(book).available;
      map.set(book.department, current);
    }
    return Array.from(map.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [books]);

  const stats = useMemo(() => {
    let availableCopies = 0;
    let ebookCount = 0;
    for (const book of books) {
      availableCopies += getBookAvailability(book).available;
      if (book.isEbookAvailable) ebookCount += 1;
    }
    return {
      titles: books.length,
      availableCopies,
      departments: departmentIndex.length,
      ebookCount,
    };
  }, [books, departmentIndex.length]);

  const firstName = user.name.split(' ')[0];

  return (
    <div className="bg-canvas">
      {/* Centerpiece Search Hero */}
      <section
        ref={heroRef}
        className="relative border-b border-line bg-surface paper-texture"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-12 pb-12 sm:pt-16 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-8">
              <p
                data-hero-stagger
                className="font-mono text-[11px] uppercase tracking-[0.12em] text-accent mb-4"
              >
                Welcome back, {firstName} · {user.department}
              </p>

              <WordRevealHeading
                as="h1"
                text="Find the right volume across every discipline, shelf, and question."
                className="font-serif text-[36px] sm:text-[46px] lg:text-[54px] font-medium tracking-[-0.025em] leading-[1.06] text-ink max-w-3xl"
              />

              <p
                data-hero-stagger
                className="mt-4 text-[15.5px] sm:text-[16.5px] text-ink-secondary max-w-2xl leading-relaxed"
              >
                Search by title, author, ISBN, subject, or department—or ask in plain language and
                explore recommendations grounded directly in our catalogue holdings.
              </p>
            </div>

            {/* Quiet real-time index summary derived from active mock dataset */}
            <div
              data-hero-stagger
              className="lg:col-span-4 lg:border-l lg:border-line lg:pl-8 grid grid-cols-2 gap-x-6 gap-y-4"
            >
              <div>
                <p className="font-serif text-2xl sm:text-3xl font-medium tabular-nums text-ink">
                  {stats.titles}
                </p>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted mt-0.5">
                  Demo titles indexed
                </p>
              </div>
              <div>
                <p className="font-serif text-2xl sm:text-3xl font-medium tabular-nums text-status-available">
                  {stats.availableCopies}
                </p>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted mt-0.5">
                  Copies on shelf
                </p>
              </div>
              <div>
                <p className="font-serif text-2xl sm:text-3xl font-medium tabular-nums text-ink">
                  {stats.departments}
                </p>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted mt-0.5">
                  Departments
                </p>
              </div>
              <div>
                <p className="font-serif text-2xl sm:text-3xl font-medium tabular-nums text-ink">
                  {stats.ebookCount}
                </p>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted mt-0.5">
                  Digital editions
                </p>
              </div>
            </div>
          </div>

          {/* Search centerpiece */}
          <div data-hero-stagger className="mt-10 max-w-4xl">
            <IntelligentSearchBar variant="hero" />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted mr-1">
                Try asking:
              </span>
              {EXAMPLE_QUERIES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => navigate(`/search?q=${encodeURIComponent(sample)}&mode=natural`)}
                  className="rounded-full border border-line bg-canvas px-3 py-1 text-xs text-ink-secondary hover:border-accent/40 hover:text-accent transition-colors cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Popular Academic Resources */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5 mb-8">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
              01 · High Circulation
            </p>
            <h2 className="mt-1 font-serif text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-ink">
              Popular Academic Resources
            </h2>
          </div>
          <Link
            to="/search?sort=relevance"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover transition-colors"
          >
            Browse full catalogue <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {booksQuery.isLoading ? (
          <BookGridSkeleton count={4} />
        ) : booksQuery.isError ? (
          <ErrorState
            message="Could not retrieve the popular catalogue resources."
            onRetry={() => booksQuery.refetch()}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
            {popularBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                saved={savedIds.has(book.id)}
                onToggleSave={(id) => toggleSaveMutation.mutate(id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Dark Editorial Contrast Band — Grounded AI Discovery */}
      <section className="bg-ink text-[#F5F3EE]">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#9CC5CB]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Grounded AI Discovery
              </p>
              <h2 className="mt-3 font-serif text-[30px] sm:text-[38px] font-medium tracking-[-0.02em] leading-[1.1] text-[#FAF8F4]">
                Describe your exam syllabus or research question. Get real shelf matches.
              </h2>
              <p className="mt-4 text-[15px] text-[#BFC6D1] max-w-2xl leading-relaxed">
                Every recommendation links straight to an indexed title with exact ISBN, chapter
                alignment, copy status, and campus wing—never fabricated citations.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/assistant"
                  className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-[#F5F3EE] text-ink px-5 py-2.5 text-sm font-medium hover:bg-white transition-colors"
                >
                  Open AI Discovery Assistant
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to={`/assistant?prompt=${encodeURIComponent('I am preparing for my database management examination. Recommend books covering normalization, indexing and transactions.')}`}
                  className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-white/20 px-4 py-2.5 text-sm font-medium text-[#E5E2DC] hover:bg-white/10 transition-colors"
                >
                  Try database exam prompt
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-[var(--radius-panel)] border border-white/12 bg-white/[0.04] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9CC5CB]">
                    Example Query
                  </span>
                  <span className="font-mono text-[10px] text-[#8E98A8]">Catalogue-grounded</span>
                </div>
                <p className="font-serif italic text-[17px] text-[#FAF8F4] leading-snug">
                  “I am preparing for my database management examination. Recommend books covering
                  normalization, indexing and transactions.”
                </p>
                <div className="pt-2 border-t border-white/10 space-y-2 text-xs text-[#C6CDD8]">
                  <p className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-[#F5F3EE]">
                      Database System Concepts (7th ed.)
                    </span>
                    <span className="font-mono text-[10.5px] text-[#7DD3AA] shrink-0">2 avail.</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-[#F5F3EE]">
                      Designing Data-Intensive Applications
                    </span>
                    <span className="font-mono text-[10.5px] text-[#7DD3AA] shrink-0">2 avail.</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Added & Recommended Split */}
      <section
        ref={recentSectionRef}
        className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5 mb-8">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
              02 · New Acquisitions
            </p>
            <h2 className="mt-1 font-serif text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-ink">
              Recently Added to the Shelves
            </h2>
          </div>
          <Link
            to="/search?sort=newest"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover transition-colors"
          >
            Sort by newest <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {recentlyAdded.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              saved={savedIds.has(book.id)}
              onToggleSave={(id) => toggleSaveMutation.mutate(id)}
            />
          ))}
        </div>
      </section>

      {/* Department & Subject Index (Clean editorial hairline ledger) */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
                03 · Discipline Index
              </p>
              <h2 className="mt-1 font-serif text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-ink">
                Explore by Department
              </h2>
              <p className="mt-3 text-sm text-ink-muted leading-relaxed">
                Navigate curated holdings organized by academic school and live physical copy counts.
              </p>
              <Link
                to="/search"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover"
              >
                Open faceted catalogue <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="lg:col-span-8">
              <div className="divide-y divide-line border-t border-b border-line">
                {departmentIndex.map((dept) => (
                  <Link
                    key={dept.name}
                    to={`/search?department=${encodeURIComponent(dept.name)}`}
                    className="group flex items-center justify-between gap-4 py-3.5 px-2 -mx-2 rounded-[var(--radius-control)] hover:bg-canvas transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-accent w-12 shrink-0">
                        {dept.code}
                      </span>
                      <span className="font-serif text-[18px] text-ink group-hover:text-accent transition-colors truncate">
                        {dept.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-6 shrink-0 text-xs font-mono tabular-nums text-ink-muted">
                      <span className="hidden sm:inline">{dept.count} title{dept.count === 1 ? '' : 's'}</span>
                      <span className="text-status-available">{dept.available} avail.</span>
                      <ArrowRight className="h-3.5 w-3.5 text-ink-subtle group-hover:text-accent group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recommended For You */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5 mb-8">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
              04 · Selected For {user.department}
            </p>
            <h2 className="mt-1 font-serif text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-ink">
              Recommended for Your Coursework
            </h2>
          </div>
          <Link
            to="/assistant"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover transition-colors"
          >
            Refine with AI <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {recommendedBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              saved={savedIds.has(book.id)}
              onToggleSave={(id) => toggleSaveMutation.mutate(id)}
              compact
            />
          ))}
        </div>
      </section>

      {/* Saved & Recently Viewed Rail */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 border-t border-line pt-12">
          {/* Saved Books */}
          <div>
            <div className="flex items-center justify-between mb-5">
              <h3 className="flex items-center gap-2 font-serif text-xl font-medium text-ink">
                <Bookmark className="h-4 w-4 text-accent" aria-hidden="true" />
                Saved Reading List
              </h3>
              <Link to="/saved" className="text-xs font-medium text-accent hover:text-accent-hover">
                Manage list →
              </Link>
            </div>
            {(savedQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-ink-muted rounded-[var(--radius-panel)] border border-dashed border-line-strong p-6">
                No books saved yet. Bookmark titles while browsing to keep them here.
              </p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {(savedQuery.data ?? []).slice(0, 3).map((book) => (
                  <li key={book.id}>
                    <Link
                      to={`/books/${book.id}`}
                      className="flex items-center gap-4 py-3.5 hover:bg-surface/70 transition-colors px-2 -mx-2 rounded-[var(--radius-control)]"
                    >
                      <div className="w-12 shrink-0">
                        <BookCover book={book} size="xs" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-[15.5px] font-medium text-ink truncate">
                          {book.title}
                        </p>
                        <p className="text-xs text-ink-muted truncate">{formatAuthors(book.authors)}</p>
                      </div>
                      <span className="font-mono text-[10.5px] text-ink-muted tabular-nums shrink-0">
                        {getBookAvailability(book).available} avail.
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recently Viewed */}
          <div>
            <div className="flex items-center justify-between mb-5">
              <h3 className="flex items-center gap-2 font-serif text-xl font-medium text-ink">
                <Clock className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                Recently Viewed
              </h3>
              <Link to="/search" className="text-xs font-medium text-ink-muted hover:text-ink">
                Explore more →
              </Link>
            </div>
            {(recentQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-ink-muted rounded-[var(--radius-panel)] border border-dashed border-line-strong p-6">
                Books you inspect will appear here for quick return.
              </p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {(recentQuery.data ?? []).slice(0, 3).map((book) => (
                  <li key={book.id}>
                    <Link
                      to={`/books/${book.id}`}
                      className="flex items-center gap-4 py-3.5 hover:bg-surface/70 transition-colors px-2 -mx-2 rounded-[var(--radius-control)]"
                    >
                      <div className="w-12 shrink-0">
                        <BookCover book={book} size="xs" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-[15.5px] font-medium text-ink truncate">
                          {book.title}
                        </p>
                        <p className="text-xs text-ink-muted truncate">{formatAuthors(book.authors)}</p>
                      </div>
                      <span className="font-mono text-[10.5px] text-ink-muted shrink-0">
                        {book.callNumber}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
