import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Edit3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/States';
import { libraryApi } from '@/services/api';

export function LibrarianValidationPage() {
  const { user, pushToast } = useApp();
  const queryClient = useQueryClient();

  const booksQuery = useQuery({
    queryKey: ['admin-books'],
    queryFn: () => libraryApi.getAllBooksAdmin(),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => libraryApi.bulkUpdateApproval([id], 'approved', user.name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['books'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({ title: 'Record validated & published', tone: 'success' });
    },
  });

  const flagged = (booksQuery.data ?? []).filter(
    (b) => b.metadataIssues.length > 0 || b.approvalStatus === 'needs_metadata' || b.approvalStatus === 'pending_review'
  );

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
          Quality Assurance
        </p>
        <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
          Metadata Validation Queue
        </h1>
      </header>

      {flagged.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-status-available" />}
          title="All catalogue records validated"
          description="Every title passes ISBN, abstract, subject heading, and shelf readiness checks."
        />
      ) : (
        <div className="space-y-4">
          {flagged.map((book) => (
            <article
              key={book.id}
              className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-paper-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={book.approvalStatus === 'needs_metadata' ? 'unavailable' : 'limited'} dot>
                    {book.approvalStatus.replace('_', ' ')}
                  </Badge>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">ISBN {book.isbn}</span>
                </div>
                <h2 className="font-serif text-xl font-medium text-ink">{book.title}</h2>
                {book.metadataIssues.length > 0 ? (
                  <ul className="space-y-1 pt-1">
                    {book.metadataIssues.map((issue) => (
                      <li key={issue} className="flex items-center gap-2 text-xs text-status-unavailable">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {issue}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-muted">No blocking metadata errors; awaiting final librarian approval.</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link to={`/librarian/books/${book.id}/edit`}>
                  <Button variant="outline" size="sm">
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Fix Metadata
                  </Button>
                </Link>
                <Button size="sm" onClick={() => approveMutation.mutate(book.id)}>
                  Approve
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
