import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Grid2X2, List, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { BookCard, BookListRow } from '@/components/books/BookCard';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { BookGridSkeleton, EmptyState, ErrorState } from '@/components/common/States';
import { IntelligentSearchBar } from '@/components/search/IntelligentSearchBar';
import { libraryApi } from '@/services/api';
import type { BookCategory, SearchFilters, SearchMode } from '@/types';
import { cn } from '@/utils/cn';

export function SearchResultsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useApp();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const query = searchParams.get('q') ?? '';
  const mode = (searchParams.get('mode') as SearchMode | null) ?? 'all';
  const sort = (searchParams.get('sort') as SearchFilters['sort'] | null) ?? 'relevance';
  const availability = (searchParams.get('availability') as SearchFilters['availability'] | null) ?? 'all';
  const departments = searchParams.getAll('department');
  const subjects = searchParams.getAll('subject');
  const authors = searchParams.getAll('author');
  const categories = searchParams.getAll('category') as BookCategory[];
  const yearMin = searchParams.get('yearMin') ? Number(searchParams.get('yearMin')) : undefined;
  const yearMax = searchParams.get('yearMax') ? Number(searchParams.get('yearMax')) : undefined;

  const filters: SearchFilters = useMemo(
    () => ({
      query,
      mode,
      departments,
      subjects,
      authors,
      categories,
      yearMin,
      yearMax,
      availability,
      sort,
    }),
    [query, mode, departments.join('|'), subjects.join('|'), authors.join('|'), categories.join('|'), yearMin, yearMax, availability, sort]
  );

  const resultsQuery = useQuery({
    queryKey: ['search', filters],
    queryFn: () => libraryApi.searchBooks(filters),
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
        title: res.saved ? 'Saved to reading list' : 'Removed from reading list',
        tone: 'success',
      });
    },
  });

  const savedIds = useMemo(
    () => new Set((savedQuery.data ?? []).map((b) => b.id)),
    [savedQuery.data]
  );

  const updateParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    setSearchParams(next);
  };

  const toggleMultiParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    const current = next.getAll(key);
    next.delete(key);
    if (current.includes(value)) {
      current.filter((v) => v !== value).forEach((v) => next.append(key, v));
    } else {
      [...current, value].forEach((v) => next.append(key, v));
    }
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    const next = new URLSearchParams();
    if (query) next.set('q', query);
    if (mode !== 'all') next.set('mode', mode);
    setSearchParams(next);
  };

  const activeFilterCount =
    departments.length +
    subjects.length +
    authors.length +
    categories.length +
    (availability !== 'all' ? 1 : 0) +
    (yearMin ? 1 : 0) +
    (yearMax ? 1 : 0);

  const facets = resultsQuery.data?.facets;

  const renderFilters = () => (
    <div className="space-y-6 text-sm">
      {/* Availability */}
      <div>
        <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-2.5">
          Availability
        </h3>
        <div className="space-y-1.5">
          {[
            { id: 'all', label: 'All holdings' },
            { id: 'available', label: 'Available on shelf' },
            { id: 'ebook', label: 'Digital edition (eBook)' },
          ].map((opt) => (
            <label key={opt.id} className="flex items-center gap-2 cursor-pointer text-ink-secondary hover:text-ink">
              <input
                type="radio"
                name="availability"
                checked={availability === opt.id}
                onChange={() => updateParam('availability', opt.id === 'all' ? undefined : opt.id)}
                className="accent-accent"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Department */}
      {facets && (
        <div className="border-t border-line pt-5">
          <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-2.5">
            Department
          </h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {facets.departments.map((d) => (
              <label
                key={d.value}
                className="flex items-center justify-between gap-2 cursor-pointer text-ink-secondary hover:text-ink"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={departments.includes(d.value)}
                    onChange={() => toggleMultiParam('department', d.value)}
                    className="accent-accent rounded"
                  />
                  <span className="truncate">{d.value}</span>
                </span>
                <span className="font-mono text-[10.5px] text-ink-subtle tabular-nums">{d.count}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Book category */}
      {facets && (
        <div className="border-t border-line pt-5">
          <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-2.5">
            Book Category
          </h3>
          <div className="space-y-1.5">
            {facets.categories.map((c) => (
              <label
                key={c.value}
                className="flex items-center justify-between gap-2 cursor-pointer text-ink-secondary hover:text-ink"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={categories.includes(c.value)}
                    onChange={() => toggleMultiParam('category', c.value)}
                    className="accent-accent"
                  />
                  <span className="truncate">{c.value}</span>
                </span>
                <span className="font-mono text-[10.5px] text-ink-subtle tabular-nums">{c.count}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Publication year */}
      <div className="border-t border-line pt-5">
        <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-2.5">
          Publication Year
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={1900}
            max={2030}
            placeholder="From"
            aria-label="Publication year from"
            value={yearMin ?? ''}
            onChange={(e) => updateParam('yearMin', e.target.value || undefined)}
            className="h-9 rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 text-xs tabular-nums focus:outline-none focus:border-accent"
          />
          <input
            type="number"
            min={1900}
            max={2030}
            placeholder="To"
            aria-label="Publication year to"
            value={yearMax ?? ''}
            onChange={(e) => updateParam('yearMax', e.target.value || undefined)}
            className="h-9 rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 text-xs tabular-nums focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Subject */}
      {facets && (
        <div className="border-t border-line pt-5">
          <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-2.5">
            Subject
          </h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {facets.subjects.slice(0, 12).map((s) => (
              <label
                key={s.value}
                className="flex items-center justify-between gap-2 cursor-pointer text-ink-secondary hover:text-ink"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={subjects.includes(s.value)}
                    onChange={() => toggleMultiParam('subject', s.value)}
                    className="accent-accent"
                  />
                  <span className="truncate">{s.value}</span>
                </span>
                <span className="font-mono text-[10.5px] text-ink-subtle tabular-nums">{s.count}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Author */}
      {facets && (
        <div className="border-t border-line pt-5">
          <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-2.5">
            Author
          </h3>
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {facets.authors.slice(0, 10).map((a) => (
              <label
                key={a.value}
                className="flex items-center justify-between gap-2 cursor-pointer text-ink-secondary hover:text-ink"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={authors.includes(a.value)}
                    onChange={() => toggleMultiParam('author', a.value)}
                    className="accent-accent"
                  />
                  <span className="truncate">{a.value}</span>
                </span>
                <span className="font-mono text-[10.5px] text-ink-subtle tabular-nums">{a.count}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Search header */}
      <div className="max-w-4xl mb-8">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted mb-2">
          Catalogue Discovery
        </p>
        <h1 className="font-serif text-[30px] sm:text-[36px] font-medium tracking-[-0.02em] text-ink mb-5">
          {query ? `Results for “${query}”` : 'Browse University Catalogue'}
        </h1>
        <IntelligentSearchBar
          initialQuery={query}
          initialMode={mode}
          variant="compact"
          onSearch={(nextQ, nextMode) => {
            const next = new URLSearchParams(searchParams);
            if (nextQ) next.set('q', nextQ);
            else next.delete('q');
            if (nextMode !== 'all') next.set('mode', nextMode);
            else next.delete('mode');
            setSearchParams(next);
          }}
        />
        {resultsQuery.data?.interpretedIntent && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Query mode: {resultsQuery.data.interpretedIntent}
          </p>
        )}
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop filters sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-[var(--radius-panel)] border border-line bg-surface p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-line">
              <span className="font-medium text-sm text-ink">Filters</span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs text-accent hover:text-accent-hover cursor-pointer"
                >
                  Clear ({activeFilterCount})
                </button>
              )}
            </div>
            {renderFilters()}
          </div>
        </aside>

        {/* Results pane */}
        <div className="lg:col-span-9 min-w-0">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 mb-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </button>
              <p className="text-sm text-ink-secondary tabular-nums">
                <strong className="font-medium text-ink">{resultsQuery.data?.total ?? 0}</strong>{' '}
                {(resultsQuery.data?.total ?? 0) === 1 ? 'volume' : 'volumes'} matched
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                <span className="hidden sm:inline">Sort</span>
                <select
                  value={sort}
                  onChange={(e) => updateParam('sort', e.target.value)}
                  className="h-9 rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 py-0 leading-normal text-xs text-ink focus:outline-none focus:border-accent"
                >
                  <option value="relevance">Relevance</option>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title_asc">Title A–Z</option>
                  <option value="availability">Most available</option>
                </select>
              </label>

              <div
                className="inline-flex rounded-[var(--radius-control)] border border-line bg-surface p-0.5"
                role="group"
                aria-label="Results view mode"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={cn(
                    'rounded-[4px] p-1.5 transition-colors cursor-pointer',
                    viewMode === 'grid' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
                  )}
                  aria-label="Grid view"
                >
                  <Grid2X2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                  className={cn(
                    'rounded-[4px] p-1.5 transition-colors cursor-pointer',
                    viewMode === 'list' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
                  )}
                  aria-label="List view"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Active filter chips */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {departments.map((d) => (
                <button key={d} type="button" onClick={() => toggleMultiParam('department', d)} className="cursor-pointer">
                  <Badge tone="accent">
                    Dept: {d} <X className="h-3 w-3 ml-0.5" />
                  </Badge>
                </button>
              ))}
              {subjects.map((s) => (
                <button key={s} type="button" onClick={() => toggleMultiParam('subject', s)} className="cursor-pointer">
                  <Badge tone="accent">
                    Subject: {s} <X className="h-3 w-3 ml-0.5" />
                  </Badge>
                </button>
              ))}
              {authors.map((a) => (
                <button key={a} type="button" onClick={() => toggleMultiParam('author', a)} className="cursor-pointer">
                  <Badge tone="accent">
                    Author: {a} <X className="h-3 w-3 ml-0.5" />
                  </Badge>
                </button>
              ))}
              {categories.map((c) => (
                <button key={c} type="button" onClick={() => toggleMultiParam('category', c)} className="cursor-pointer">
                  <Badge tone="accent">
                    {c} <X className="h-3 w-3 ml-0.5" />
                  </Badge>
                </button>
              ))}
              {availability !== 'all' && (
                <button type="button" onClick={() => updateParam('availability', undefined)} className="cursor-pointer">
                  <Badge tone="accent">
                    {availability === 'available' ? 'On shelf' : 'eBook only'} <X className="h-3 w-3 ml-0.5" />
                  </Badge>
                </button>
              )}
              {(yearMin || yearMax) && (
                <button
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete('yearMin');
                    next.delete('yearMax');
                    setSearchParams(next);
                  }}
                  className="cursor-pointer"
                >
                  <Badge tone="accent">
                    Year: {yearMin ?? 'Any'}–{yearMax ?? 'Present'} <X className="h-3 w-3 ml-0.5" />
                  </Badge>
                </button>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-2 ml-1 cursor-pointer"
              >
                Reset all
              </button>
            </div>
          )}

          {/* Results body */}
          {resultsQuery.isLoading ? (
            <BookGridSkeleton count={6} />
          ) : resultsQuery.isError ? (
            <ErrorState
              message="We encountered an issue querying the demo catalogue."
              onRetry={() => resultsQuery.refetch()}
            />
          ) : resultsQuery.data && resultsQuery.data.items.length === 0 ? (
            <EmptyState
              title="No matching volumes found"
              description="Try broadening your keywords, clearing one or more filters, or asking the AI Discovery Assistant in natural language."
              action={
                <div className="flex flex-wrap gap-2 justify-center">
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>
                    Clear filters
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => navigate(query ? `/assistant?prompt=${encodeURIComponent(query)}` : '/assistant')}
                  >
                    Ask AI Assistant
                  </Button>
                </div>
              }
            />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
              {(resultsQuery.data?.items ?? []).map(({ book, matchReasons }) => (
                <BookCard
                  key={book.id}
                  book={book}
                  saved={savedIds.has(book.id)}
                  onToggleSave={(id) => toggleSaveMutation.mutate(id)}
                  matchReasons={query ? matchReasons : undefined}
                />
              ))}
            </div>
          ) : (
            <div>
              {(resultsQuery.data?.items ?? []).map(({ book, matchReasons }) => (
                <BookListRow
                  key={book.id}
                  book={book}
                  saved={savedIds.has(book.id)}
                  onToggleSave={(id) => toggleSaveMutation.mutate(id)}
                  matchReasons={query ? matchReasons : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-ink/35"
            onClick={() => setMobileFiltersOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-80 max-w-[90vw] bg-surface h-full flex flex-col border-l border-line shadow-paper-lg">
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <span className="font-serif text-lg font-medium text-ink">Filter Catalogue</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 rounded text-ink-muted hover:text-ink cursor-pointer"
                aria-label="Close filters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">{renderFilters()}</div>
            <div className="border-t border-line p-4 flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={clearAllFilters}>
                Clear
              </Button>
              <Button size="sm" className="flex-1" onClick={() => setMobileFiltersOpen(false)}>
                View {resultsQuery.data?.total ?? 0} results
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
