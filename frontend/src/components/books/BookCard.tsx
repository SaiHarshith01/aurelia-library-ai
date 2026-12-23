import { Bookmark, BookmarkCheck, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BookCover } from '@/components/books/BookCover';
import { Badge } from '@/components/common/Badge';
import { formatAuthors, getBookAvailability } from '@/utils/bookUtils';
import type { Book } from '@/types';
import { cn } from '@/utils/cn';

export function BookCard({
  book,
  saved = false,
  onToggleSave,
  matchReasons,
  compact = false,
}: {
  book: Book;
  saved?: boolean;
  onToggleSave?: (bookId: string) => void;
  matchReasons?: string[];
  compact?: boolean;
}) {
  const availability = getBookAvailability(book);

  return (
    <article className="group flex flex-col h-full">
      <div className="relative">
        <Link
          to={`/books/${book.id}`}
          className="block rounded-[4px] bg-surface-muted p-4 sm:p-5 transition-colors duration-200 group-hover:bg-[#EAE5DA]"
        >
          <div className="mx-auto max-w-[168px] transition-transform duration-300 group-hover:-translate-y-1">
            <BookCover book={book} size={compact ? 'sm' : 'md'} />
          </div>
        </Link>
        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(book.id)}
            aria-label={saved ? `Remove ${book.title} from reading list` : `Save ${book.title} to reading list`}
            aria-pressed={saved}
            className={cn(
              'absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border transition-all cursor-pointer',
              saved
                ? 'bg-accent text-white border-accent shadow-paper-sm'
                : 'bg-surface/92 text-ink-muted border-line hover:text-ink hover:bg-surface'
            )}
          >
            {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      <div className="flex flex-col flex-1 pt-3.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
          <span className="truncate">{book.department}</span>
          <span className="tabular-nums shrink-0">{book.publicationYear}</span>
        </div>

        <h3 className="mt-1.5 font-serif text-[17px] font-medium leading-[1.28] text-ink">
          <Link to={`/books/${book.id}`} className="hover:text-accent transition-colors line-clamp-2">
            {book.title}
          </Link>
        </h3>

        <p className="mt-1 text-xs text-ink-secondary line-clamp-1">
          {formatAuthors(book.authors)}
        </p>

        {matchReasons && matchReasons.length > 0 && (
          <p className="mt-2 text-[11px] text-accent leading-snug line-clamp-1">
            Matched: {matchReasons.join(' · ')}
          </p>
        )}

        <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-line/80">
          <Badge tone={availability.tone} dot>
            {availability.label}
          </Badge>
          {book.isEbookAvailable && (
            <span className="text-[10.5px] font-mono uppercase tracking-[0.04em] text-ink-muted">
              eBook
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export function BookListRow({
  book,
  saved = false,
  onToggleSave,
  matchReasons,
}: {
  book: Book;
  saved?: boolean;
  onToggleSave?: (bookId: string) => void;
  matchReasons?: string[];
}) {
  const availability = getBookAvailability(book);

  return (
    <article className="group flex flex-col sm:flex-row gap-5 py-5 border-b border-line transition-colors hover:bg-surface/60 px-2 -mx-2 rounded-[var(--radius-control)]">
      <Link to={`/books/${book.id}`} className="shrink-0 w-[92px] sm:w-[104px]">
        <BookCover
          book={book}
          size="sm"
          className="transition-transform duration-300 group-hover:-translate-y-0.5"
        />
      </Link>

      <div className="min-w-0 flex-1 flex flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-ink-muted">
          <span>{book.department}</span>
          <span aria-hidden="true">·</span>
          <span>{book.category}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{book.publicationYear}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{book.callNumber}</span>
        </div>

        <h3 className="mt-1.5 font-serif text-xl font-medium text-ink leading-snug">
          <Link to={`/books/${book.id}`} className="hover:text-accent transition-colors">
            {book.title}
          </Link>
        </h3>

        <p className="mt-0.5 text-sm text-ink-secondary">{formatAuthors(book.authors)}</p>

        <p className="mt-2 text-sm text-ink-muted line-clamp-2 max-w-2xl leading-relaxed">
          {book.description || 'Catalogue abstract pending librarian review.'}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Badge tone={availability.tone} dot>
            {availability.label}
          </Badge>
          <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {availability.primaryLocation}
          </span>
          {book.isEbookAvailable && <Badge tone="info">Digital Edition</Badge>}
        </div>

        {matchReasons && matchReasons.length > 0 && (
          <p className="mt-2 text-xs text-accent">
            Why it ranked: {matchReasons.join(' · ')}
          </p>
        )}
      </div>

      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(book.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              saved
                ? 'bg-accent-soft text-accent-ink border-accent/25'
                : 'bg-surface text-ink-secondary border-line hover:border-line-strong hover:text-ink'
            )}
          >
            {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
            {saved ? 'Saved' : 'Save'}
          </button>
        )}
        <Link
          to={`/books/${book.id}`}
          className="text-xs font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap"
        >
          View details →
        </Link>
      </div>
    </article>
  );
}
