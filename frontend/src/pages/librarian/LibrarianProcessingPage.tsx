import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { libraryApi } from '@/services/api';
import type { ProcessingStage } from '@/types';

const STAGES: { id: ProcessingStage; label: string; hint: string }[] = [
  { id: 'ordered', label: 'Ordered', hint: 'Purchase order issued' },
  { id: 'received', label: 'Received', hint: 'At receiving desk' },
  { id: 'cataloging', label: 'Cataloging', hint: 'MARC / subject review' },
  { id: 'shelved', label: 'Shelved', hint: 'Barcode scanned on stack' },
  { id: 'published', label: 'Published', hint: 'Visible in discovery' },
];

export function LibrarianProcessingPage() {
  const booksQuery = useQuery({
    queryKey: ['admin-books'],
    queryFn: () => libraryApi.getAllBooksAdmin(),
  });

  const books = booksQuery.data ?? [];

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
          Acquisition Workflow
        </p>
        <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
          Processing Status
        </h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {STAGES.map((stage) => {
          const stageBooks = books.filter((b) => b.processingStage === stage.id);
          return (
            <section
              key={stage.id}
              className="rounded-[var(--radius-panel)] border border-line bg-surface flex flex-col overflow-hidden"
            >
              <div className="border-b border-line bg-canvas/70 px-4 py-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-medium text-ink">{stage.label}</h2>
                  <p className="text-[11px] text-ink-muted">{stage.hint}</p>
                </div>
                <span className="font-mono text-xs tabular-nums rounded-full bg-surface-muted px-2 py-0.5 text-ink-secondary">
                  {stageBooks.length}
                </span>
              </div>
              <div className="p-3 space-y-2.5 flex-1">
                {stageBooks.length === 0 ? (
                  <p className="text-xs text-ink-subtle py-4 text-center">No titles in stage</p>
                ) : (
                  stageBooks.slice(0, 6).map((book) => (
                    <Link
                      key={book.id}
                      to={`/librarian/books/${book.id}/edit`}
                      className="block rounded-[var(--radius-control)] border border-line bg-canvas/60 p-3 hover:border-accent/40 transition-colors"
                    >
                      <p className="font-serif text-[14px] font-medium text-ink leading-snug line-clamp-2">
                        {book.title}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-ink-muted">
                        {book.departmentCode} · {book.addedAt}
                      </p>
                    </Link>
                  ))
                )}
                {stageBooks.length > 6 && (
                  <p className="text-[11px] text-center text-ink-muted pt-1">
                    +{stageBooks.length - 6} more in catalogue
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
