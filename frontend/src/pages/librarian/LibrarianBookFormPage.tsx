import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/common/Button';
import { libraryApi } from '@/services/api';
import type { ApprovalStatus, BookCategory, CoverPaletteKey } from '@/types';
import { isValidIsbn } from '@/utils/bookUtils';

export function LibrarianBookFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, pushToast } = useApp();

  const existingQuery = useQuery({
    queryKey: ['book-edit', id],
    queryFn: () => libraryApi.getBookById(id!),
    enabled: isEditing,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => libraryApi.getDepartments(),
  });

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [isbn, setIsbn] = useState('');
  const [publisher, setPublisher] = useState('');
  const [publicationYear, setPublicationYear] = useState(String(new Date().getFullYear()));
  const [edition, setEdition] = useState('1st Edition');
  const [pages, setPages] = useState('320');
  const [callNumber, setCallNumber] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [category, setCategory] = useState<BookCategory>('Textbook');
  const [level, setLevel] = useState<'Introductory' | 'Intermediate' | 'Advanced' | 'Graduate'>('Intermediate');
  const [subjects, setSubjects] = useState('');
  const [description, setDescription] = useState('');
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('approved');
  const [coverPalette, setCoverPalette] = useState<CoverPaletteKey>('teal');
  const [isEbookAvailable, setIsEbookAvailable] = useState(false);
  const [initialCopies, setInitialCopies] = useState('1');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const book = existingQuery.data;
    if (!book) return;
    setTitle(book.title);
    setSubtitle(book.subtitle ?? '');
    setAuthors(book.authors.join(', '));
    setIsbn(book.isbn);
    setPublisher(book.publisher);
    setPublicationYear(String(book.publicationYear));
    setEdition(book.edition);
    setPages(String(book.pages));
    setCallNumber(book.callNumber);
    setDepartment(book.department);
    setCategory(book.category);
    setLevel(book.level);
    setSubjects(book.subjects.join(', '));
    setDescription(book.description);
    setApprovalStatus(book.approvalStatus);
    setCoverPalette(book.coverPalette);
    setIsEbookAvailable(book.isEbookAvailable);
  }, [existingQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const deptObj = departmentsQuery.data?.find((d) => d.name === department);
      const deptCode = deptObj?.code ?? 'GEN';
      const authorList = authors.split(',').map((a) => a.trim()).filter(Boolean);
      const subjectList = subjects.split(',').map((s) => s.trim()).filter(Boolean);

      if (isEditing && id) {
        return libraryApi.updateBook(
          id,
          {
            title: title.trim(),
            subtitle: subtitle.trim() || undefined,
            authors: authorList,
            isbn: isbn.replace(/[-\s]/g, ''),
            publisher: publisher.trim(),
            publicationYear: Number(publicationYear),
            edition: edition.trim(),
            pages: Number(pages) || 0,
            callNumber: callNumber.trim(),
            department,
            departmentCode: deptCode,
            category,
            level,
            subjects: subjectList,
            description: description.trim(),
            approvalStatus,
            coverPalette,
            isEbookAvailable,
            processingStage: approvalStatus === 'approved' ? 'published' : 'cataloging',
            metadataIssues: description.trim() ? [] : ['Abstract / description is empty'],
          },
          user.name
        );
      }

      const copiesCount = Math.max(0, Math.min(10, Number(initialCopies) || 0));
      const generatedCopies = Array.from({ length: copiesCount }).map((_, idx) => ({
        id: `cp-new-${Date.now()}-${idx}`,
        bookId: 'pending',
        barcode: `AUR-${deptCode}-${Math.floor(100000 + Math.random() * 899999)}`,
        campusBranch: 'Central Reading Room',
        floor: 'Floor 1',
        section: 'New Acquisitions',
        shelfCode: `CRR-1N-${String(idx + 1).padStart(2, '0')}`,
        status: 'available' as const,
        condition: 'Fine' as const,
        lastScannedAt: new Date().toISOString().slice(0, 10),
      }));

      return libraryApi.createBook(
        {
          title: title.trim(),
          subtitle: subtitle.trim() || undefined,
          authors: authorList,
          isbn: isbn.replace(/[-\s]/g, ''),
          publisher: publisher.trim(),
          publicationYear: Number(publicationYear),
          edition: edition.trim(),
          pages: Number(pages) || 0,
          language: 'English',
          callNumber: callNumber.trim() || `${deptCode}.${publicationYear}`,
          category,
          department,
          departmentCode: deptCode,
          subjects: subjectList,
          tags: subjectList.map((s) => s.toLowerCase().replace(/\s+/g, '-')),
          description: description.trim(),
          level,
          tableOfContents: [],
          coverPalette,
          imprintLabel: `${deptCode} Collection`,
          approvalStatus,
          processingStage: approvalStatus === 'approved' ? 'published' : 'cataloging',
          copies: generatedCopies,
          isEbookAvailable,
        },
        user.name
      );
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['books'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({
        title: isEditing ? 'Catalogue record updated' : 'Book added to catalogue',
        description: `${saved.title} is now live in the demo store.`,
        tone: 'success',
      });
      navigate('/librarian/catalogue');
    },
  });

  const validate = () => {
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = 'Title is required.';
    if (!authors.trim()) next.authors = 'Enter at least one author.';
    if (!isbn.trim()) next.isbn = 'ISBN is required.';
    else if (!isValidIsbn(isbn)) next.isbn = 'Enter a valid ISBN-10 or ISBN-13 checksum (e.g. 9780262046305).';
    if (!publisher.trim()) next.publisher = 'Publisher is required.';
    const yr = Number(publicationYear);
    if (!yr || yr < 1450 || yr > 2030) next.publicationYear = 'Enter a valid year between 1450 and 2030.';
    if (!subjects.trim()) next.subjects = 'Provide at least one subject heading.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    saveMutation.mutate();
  };

  const inputClass =
    'w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink focus:outline-none focus:border-accent';

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        to="/librarian/catalogue"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to catalogue
      </Link>

      <header className="border-b border-line pb-5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
          {isEditing ? 'Edit Metadata Record' : 'New Acquisition Intake'}
        </p>
        <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
          {isEditing ? 'Edit Book Record' : 'Add New Book'}
        </h1>
      </header>

      <form onSubmit={handleSubmit} className="rounded-[var(--radius-panel)] border border-line bg-surface p-6 sm:p-8 space-y-6 shadow-paper-sm" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label htmlFor="book-title" className="block text-xs font-medium text-ink mb-1.5">
              Title *
            </label>
            <input id="book-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
            {errors.title && <p className="mt-1 text-xs text-status-unavailable">{errors.title}</p>}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="book-subtitle" className="block text-xs font-medium text-ink mb-1.5">
              Subtitle
            </label>
            <input id="book-subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={inputClass} />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="book-authors" className="block text-xs font-medium text-ink mb-1.5">
              Authors (comma-separated) *
            </label>
            <input id="book-authors" value={authors} onChange={(e) => setAuthors(e.target.value)} placeholder="e.g. Martin Kleppmann" className={inputClass} />
            {errors.authors && <p className="mt-1 text-xs text-status-unavailable">{errors.authors}</p>}
          </div>

          <div>
            <label htmlFor="book-isbn" className="block text-xs font-medium text-ink mb-1.5">
              ISBN-10 / ISBN-13 *
            </label>
            <input id="book-isbn" value={isbn} onChange={(e) => setIsbn(e.target.value)} placeholder="9780262046305" className={`${inputClass} font-mono`} />
            {errors.isbn && <p className="mt-1 text-xs text-status-unavailable">{errors.isbn}</p>}
          </div>

          <div>
            <label htmlFor="book-publisher" className="block text-xs font-medium text-ink mb-1.5">
              Publisher *
            </label>
            <input id="book-publisher" value={publisher} onChange={(e) => setPublisher(e.target.value)} className={inputClass} />
            {errors.publisher && <p className="mt-1 text-xs text-status-unavailable">{errors.publisher}</p>}
          </div>

          <div>
            <label htmlFor="book-year" className="block text-xs font-medium text-ink mb-1.5">
              Publication Year *
            </label>
            <input id="book-year" type="number" value={publicationYear} onChange={(e) => setPublicationYear(e.target.value)} className={`${inputClass} tabular-nums`} />
            {errors.publicationYear && <p className="mt-1 text-xs text-status-unavailable">{errors.publicationYear}</p>}
          </div>

          <div>
            <label htmlFor="book-edition" className="block text-xs font-medium text-ink mb-1.5">
              Edition
            </label>
            <input id="book-edition" value={edition} onChange={(e) => setEdition(e.target.value)} className={inputClass} />
          </div>

          <div>
            <label htmlFor="book-dept" className="block text-xs font-medium text-ink mb-1.5">
              Department
            </label>
            <select id="book-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
              {(departmentsQuery.data ?? []).map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="book-cat" className="block text-xs font-medium text-ink mb-1.5">
              Category
            </label>
            <select id="book-cat" value={category} onChange={(e) => setCategory(e.target.value as BookCategory)} className={inputClass}>
              {['Textbook', 'Monograph', 'Reference', 'Research Handbook', 'Primary Source', 'Anthology'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="book-call" className="block text-xs font-medium text-ink mb-1.5">
              Call Number
            </label>
            <input id="book-call" value={callNumber} onChange={(e) => setCallNumber(e.target.value)} placeholder="QA76.9.D3" className={`${inputClass} font-mono`} />
          </div>

          <div>
            <label htmlFor="book-level" className="block text-xs font-medium text-ink mb-1.5">
              Academic Level
            </label>
            <select id="book-level" value={level} onChange={(e) => setLevel(e.target.value as typeof level)} className={inputClass}>
              {['Introductory', 'Intermediate', 'Advanced', 'Graduate'].map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="book-subjects" className="block text-xs font-medium text-ink mb-1.5">
              Subjects (comma-separated) *
            </label>
            <input id="book-subjects" value={subjects} onChange={(e) => setSubjects(e.target.value)} placeholder="Database Management, SQL, Indexing" className={inputClass} />
            {errors.subjects && <p className="mt-1 text-xs text-status-unavailable">{errors.subjects}</p>}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="book-desc" className="block text-xs font-medium text-ink mb-1.5">
              Abstract / Description
            </label>
            <textarea
              id="book-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface p-3 text-sm text-ink focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="book-status" className="block text-xs font-medium text-ink mb-1.5">
              Approval Status
            </label>
            <select id="book-status" value={approvalStatus} onChange={(e) => setApprovalStatus(e.target.value as ApprovalStatus)} className={inputClass}>
              <option value="approved">Approved (Published)</option>
              <option value="pending_review">Pending review</option>
              <option value="needs_metadata">Needs metadata</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label htmlFor="book-palette" className="block text-xs font-medium text-ink mb-1.5">
              Binding Cover Tone
            </label>
            <select id="book-palette" value={coverPalette} onChange={(e) => setCoverPalette(e.target.value as CoverPaletteKey)} className={inputClass}>
              {['teal', 'indigo', 'ochre', 'oxblood', 'sage', 'charcoal', 'botanical', 'umber'].map((p) => (
                <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
              ))}
            </select>
          </div>

          {!isEditing && (
            <div>
              <label htmlFor="book-copies" className="block text-xs font-medium text-ink mb-1.5">
                Initial Physical Copies
              </label>
              <input id="book-copies" type="number" min={0} max={10} value={initialCopies} onChange={(e) => setInitialCopies(e.target.value)} className={inputClass} />
            </div>
          )}

          <div>
            <label htmlFor="book-pages" className="block text-xs font-medium text-ink mb-1.5">
              Page Count
            </label>
            <input id="book-pages" type="number" min={0} value={pages} onChange={(e) => setPages(e.target.value)} className={inputClass} />
          </div>

          <div className="sm:col-span-2 flex items-center gap-2.5 pt-1">
            <input
              id="book-ebook"
              type="checkbox"
              checked={isEbookAvailable}
              onChange={(e) => setIsEbookAvailable(e.target.checked)}
              className="accent-accent"
            />
            <label htmlFor="book-ebook" className="text-sm text-ink-secondary">
              Digital edition (eBook) accessible via repository
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-line flex items-center justify-end gap-3">
          <Link to="/librarian/catalogue">
            <Button variant="outline">Cancel</Button>
          </Link>
          <Button type="submit" disabled={saveMutation.isPending}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {saveMutation.isPending ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Catalogue Record'}
          </Button>
        </div>
      </form>
    </div>
  );
}
