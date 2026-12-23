import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  Check,
  Copy,
  MapPin,
  Quote,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { BookCard } from '@/components/books/BookCard';
import { BookCover } from '@/components/books/BookCover';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { EmptyState, ErrorState } from '@/components/common/States';
import { libraryApi } from '@/services/api';
import {
  formatAuthors,
  formatCitation,
  formatCopyStatus,
  getBookAvailability,
} from '@/utils/bookUtils';

export function BookDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user, role, pushToast } = useApp();
  const queryClient = useQueryClient();

  const [citeOpen, setCiteOpen] = useState(false);
  const [citeStyle, setCiteStyle] = useState<'APA' | 'MLA' | 'BibTeX'>('APA');
  const [copiedCite, setCopiedCite] = useState(false);
  const [holdOpen, setHoldOpen] = useState(false);
  const [pickupBranch, setPickupBranch] = useState('Central Reading Room');

  const bookQuery = useQuery({
    queryKey: ['book', id],
    queryFn: () => libraryApi.getBookById(id!),
    enabled: Boolean(id),
  });

  const allBooksQuery = useQuery({
    queryKey: ['books'],
    queryFn: () => libraryApi.getBooks(false),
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

  const holdMutation = useMutation({
    mutationFn: () =>
      libraryApi.requestHold(id!, pickupBranch, user.name, role),
    onSuccess: () => {
      setHoldOpen(false);
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({
        title: 'Reserve hold requested (demo)',
        description: `Pickup branch: ${pickupBranch}. Recorded in the audit log.`,
        tone: 'success',
      });
    },
  });

  const book = bookQuery.data;
  const savedIds = useMemo(
    () => new Set((savedQuery.data ?? []).map((b) => b.id)),
    [savedQuery.data]
  );

  const relatedBooks = useMemo(() => {
    if (!book || !allBooksQuery.data) return [];
    return allBooksQuery.data
      .filter(
        (candidate) =>
          candidate.id !== book.id &&
          (candidate.department === book.department ||
            candidate.subjects.some((s) => book.subjects.includes(s)))
      )
      .slice(0, 4);
  }, [book, allBooksQuery.data]);

  if (bookQuery.isLoading) {
    return (
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4 aspect-[3/4] rounded skeleton-shimmer" />
          <div className="lg:col-span-8 space-y-4">
            <div className="h-6 w-40 rounded skeleton-shimmer" />
            <div className="h-12 w-3/4 rounded skeleton-shimmer" />
            <div className="h-5 w-1/2 rounded skeleton-shimmer" />
            <div className="h-28 w-full rounded skeleton-shimmer mt-8" />
          </div>
        </div>
      </div>
    );
  }

  if (bookQuery.isError) {
    return (
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-12">
        <ErrorState message="Could not load catalogue record." onRetry={() => bookQuery.refetch()} />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-12">
        <EmptyState
          title="Catalogue record not found"
          description="This title may have been archived or the record link is invalid."
          action={
            <Link to="/search">
              <Button size="sm">Return to catalogue</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const availability = getBookAvailability(book);
  const isSaved = savedIds.has(book.id);
  const citationText = formatCitation(book, citeStyle);

  const handleCopyCitation = async () => {
    try {
      await navigator.clipboard.writeText(citationText);
      setCopiedCite(true);
      window.setTimeout(() => setCopiedCite(false), 1800);
      pushToast({ title: `${citeStyle} citation copied`, tone: 'success' });
    } catch {
      pushToast({ title: 'Copy manually from the citation box', tone: 'info' });
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Link
        to="/search"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink transition-colors mb-8"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to catalogue
      </Link>

      {/* Main asymmetric editorial folio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Left: Cover & primary actions */}
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-24 space-y-5">
            <div className="rounded-[var(--radius-panel)] bg-surface-muted p-7 sm:p-9 flex items-center justify-center border border-line">
              <div className="w-full max-w-[260px]">
                <BookCover book={book} size="lg" />
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <Button onClick={() => setHoldOpen(true)} size="lg" className="w-full">
                Request Hold / Reserve
              </Button>
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="outline"
                  onClick={() => toggleSaveMutation.mutate(book.id)}
                  className="w-full"
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                      Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                      Save
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={() => setCiteOpen(true)} className="w-full">
                  <Quote className="h-4 w-4" aria-hidden="true" />
                  Cite
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Clearly separated Metadata vs Physical Availability */}
        <div className="lg:col-span-8 min-w-0 space-y-10">
          {/* Header block */}
          <div className="border-b border-line pb-7">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge tone="accent">{book.department}</Badge>
              <Badge>{book.category}</Badge>
              <Badge>{book.level}</Badge>
              {book.isEbookAvailable && <Badge tone="info">Digital Edition Available</Badge>}
            </div>

            <h1 className="font-serif text-[32px] sm:text-[42px] font-medium tracking-[-0.025em] leading-[1.08] text-ink">
              {book.title}
            </h1>
            {book.subtitle && (
              <p className="mt-2 font-serif italic text-xl text-ink-secondary leading-snug">
                {book.subtitle}
              </p>
            )}
            <p className="mt-4 text-base text-ink font-medium">{formatAuthors(book.authors)}</p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono text-ink-muted">
              <span className="tabular-nums">ISBN {book.isbn}</span>
              <span>·</span>
              <span>Call {book.callNumber}</span>
              <span>·</span>
              <span>{book.edition}</span>
              <span>·</span>
              <span className="tabular-nums">{book.publicationYear}</span>
            </div>
          </div>

          {/* SECTION A: Bibliographic Metadata */}
          <section aria-labelledby="metadata-heading">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted mb-1">
              Section A · Bibliographic Record
            </p>
            <h2 id="metadata-heading" className="font-serif text-2xl font-medium text-ink mb-4">
              Description & Metadata
            </h2>

            <p className="text-[15.5px] text-ink-secondary leading-[1.7] max-w-2xl">
              {book.description || 'Catalogue abstract has not yet been entered by the cataloging team.'}
            </p>

            <dl className="mt-7 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 border-y border-line py-5 text-sm">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Publisher
                </dt>
                <dd className="mt-1 text-ink font-medium">{book.publisher}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Publication Year
                </dt>
                <dd className="mt-1 text-ink font-medium tabular-nums">{book.publicationYear}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Edition
                </dt>
                <dd className="mt-1 text-ink font-medium">{book.edition}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  ISBN-13
                </dt>
                <dd className="mt-1 font-mono text-[13px] text-ink tabular-nums">{book.isbn}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Extent & Language
                </dt>
                <dd className="mt-1 text-ink font-medium tabular-nums">
                  {book.pages ? `${book.pages} pages` : 'Pending'} · {book.language}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Call Number
                </dt>
                <dd className="mt-1 font-mono text-[13px] text-ink">{book.callNumber}</dd>
              </div>
            </dl>

            <div className="mt-5">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted mb-2.5">
                Subjects & Keywords
              </h3>
              <div className="flex flex-wrap gap-2">
                {book.subjects.map((subject) => (
                  <Link key={subject} to={`/search?subject=${encodeURIComponent(subject)}`}>
                    <Badge tone="neutral" className="hover:border-accent/40 hover:text-accent transition-colors">
                      {subject}
                    </Badge>
                  </Link>
                ))}
                {book.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono text-[11px] text-ink-muted px-2 py-0.5 rounded bg-surface-muted"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {book.tableOfContents.length > 0 && (
              <div className="mt-7">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted mb-3">
                  Selected Contents
                </h3>
                <ol className="divide-y divide-line border-y border-line">
                  {book.tableOfContents.map((chapter, idx) => (
                    <li key={chapter} className="flex items-baseline gap-4 py-2.5 text-sm">
                      <span className="font-mono text-[11px] text-ink-muted tabular-nums w-6 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-ink-secondary">{chapter}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          {/* SECTION B: Physical Copy Availability Ledger */}
          <section
            aria-labelledby="availability-heading"
            className="rounded-[var(--radius-panel)] border border-line bg-surface p-6 shadow-paper-sm"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
                  Section B · Physical Holdings Ledger
                </p>
                <h2 id="availability-heading" className="mt-0.5 font-serif text-2xl font-medium text-ink">
                  Copy Availability & Shelf Location
                </h2>
              </div>
              <Badge tone={availability.tone} dot>
                {availability.label}
              </Badge>
            </div>

            {book.copies.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-ink">No physical copies currently shelved</p>
                <p className="mt-1 text-xs text-ink-muted">
                  {book.isEbookAvailable
                    ? 'A digital edition is marked available in the demo repository.'
                    : 'This record is currently in acquisitions or cataloging intake.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-6 px-6">
                <table className="w-full text-left text-sm min-w-[560px]">
                  <thead>
                    <tr className="border-b border-line font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
                      <th className="py-3 pr-4 font-medium">Barcode</th>
                      <th className="py-3 pr-4 font-medium">Library Location</th>
                      <th className="py-3 pr-4 font-medium">Shelf</th>
                      <th className="py-3 pr-4 font-medium">Status</th>
                      <th className="py-3 font-medium">Due / Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {book.copies.map((copy) => (
                      <tr key={copy.id}>
                        <td className="py-3.5 pr-4 font-mono text-xs text-ink tabular-nums">
                          {copy.barcode}
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="text-ink font-medium inline-flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                            {copy.campusBranch}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {copy.floor} · {copy.section}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-ink-secondary">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-ink-subtle" aria-hidden="true" />
                            {copy.shelfCode}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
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
                        </td>
                        <td className="py-3.5 text-xs text-ink-muted tabular-nums">
                          {copy.dueDate ? `Due ${copy.dueDate}` : copy.condition}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-4 pt-3 border-t border-line/70 text-[11px] text-ink-muted">
              Note: Copy barcodes, shelf codes, and loan dates are simulated demo fixtures—not live ILS data.
            </p>
          </section>
        </div>
      </div>

      {/* Related Books */}
      {relatedBooks.length > 0 && (
        <section className="mt-16 pt-12 border-t border-line">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">
            Same Department & Subjects
          </p>
          <h2 className="mt-1 font-serif text-[28px] font-medium text-ink mb-8">
            Related Volumes
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
            {relatedBooks.map((rel) => (
              <BookCard
                key={rel.id}
                book={rel}
                saved={savedIds.has(rel.id)}
                onToggleSave={(bookId) => toggleSaveMutation.mutate(bookId)}
                compact
              />
            ))}
          </div>
        </section>
      )}

      {/* Citation Modal */}
      <Modal
        open={citeOpen}
        onClose={() => setCiteOpen(false)}
        title="Cite this volume"
        description="Formatted strictly from the bibliographic record above."
      >
        <div className="flex gap-1.5 mb-4">
          {(['APA', 'MLA', 'BibTeX'] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setCiteStyle(style)}
              className={`rounded-[var(--radius-control)] px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                citeStyle === style
                  ? 'bg-ink text-white'
                  : 'bg-surface-muted text-ink-secondary hover:text-ink'
              }`}
            >
              {style}
            </button>
          ))}
        </div>
        <pre className="rounded-[var(--radius-control)] border border-line bg-canvas p-4 text-xs font-mono text-ink leading-relaxed whitespace-pre-wrap break-words">
          {citationText}
        </pre>
        <div className="mt-4 flex justify-end">
          <Button size="sm" onClick={handleCopyCitation}>
            {copiedCite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCite ? 'Copied' : 'Copy citation'}
          </Button>
        </div>
      </Modal>

      {/* Hold Request Modal */}
      <Modal
        open={holdOpen}
        onClose={() => setHoldOpen(false)}
        title="Request Reserve Hold"
        description="Choose a campus desk for pickup. This updates the in-memory demo audit log."
      >
        <div className="space-y-4">
          <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
            <p className="font-serif text-base font-medium text-ink">{book.title}</p>
            <p className="text-xs text-ink-muted mt-0.5">{formatAuthors(book.authors)}</p>
          </div>
          <div>
            <label htmlFor="pickup-branch" className="block text-xs font-medium text-ink mb-1.5">
              Pickup branch
            </label>
            <select
              id="pickup-branch"
              value={pickupBranch}
              onChange={(e) => setPickupBranch(e.target.value)}
              className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm focus:outline-none focus:border-accent"
            >
              <option value="Central Reading Room">Central Reading Room</option>
              <option value="Engineering & Computing Wing">Engineering & Computing Wing</option>
              <option value="Science Annex">Science Annex</option>
              <option value="Humanities Archive">Humanities Archive</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setHoldOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={holdMutation.isPending} onClick={() => holdMutation.mutate()}>
              {holdMutation.isPending ? 'Submitting…' : 'Confirm hold request'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
