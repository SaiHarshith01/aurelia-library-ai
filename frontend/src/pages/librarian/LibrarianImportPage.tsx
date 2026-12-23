import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { libraryApi } from '@/services/api';
import type { BookCategory } from '@/types';
import { isValidIsbn } from '@/utils/bookUtils';

interface ParsedRow {
  line: number;
  title: string;
  authors: string[];
  isbn: string;
  publisher: string;
  publicationYear: number;
  department: string;
  category: BookCategory;
  error?: string;
}

const SAMPLE_CSV = `title,authors,isbn,publisher,publicationYear,department,category
Pattern Recognition and Machine Learning,Christopher M. Bishop,9780387310732,Springer,2006,Data Science & AI,Textbook
Computer Systems: A Programmer's Perspective,Randal E. Bryant; David R. O'Hallaron,9780134092669,Pearson,2015,Computer Science,Textbook
Bad ISBN Sample Row,Unknown Author,12345,Test Press,2024,Mathematics,Monograph`;

function parseCsvText(csv: string): ParsedRow[] {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const rows: ParsedRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const parts = lines[i].split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
    const [title = '', authorsRaw = '', isbn = '', publisher = '', yearRaw = '', department = 'Computer Science', categoryRaw = 'Textbook'] = parts;
    const year = Number(yearRaw);
    let error: string | undefined;
    if (!title) error = 'Missing title';
    else if (!authorsRaw) error = 'Missing author';
    else if (!isValidIsbn(isbn)) error = 'Invalid ISBN checksum';
    else if (!year || year < 1450 || year > 2030) error = 'Invalid publication year';

    rows.push({
      line: i + 1,
      title,
      authors: authorsRaw.split(';').map((a) => a.trim()).filter(Boolean),
      isbn: isbn.replace(/[-\s]/g, ''),
      publisher: publisher || 'Unknown Publisher',
      publicationYear: year || 2025,
      department,
      category: (['Textbook', 'Monograph', 'Reference', 'Research Handbook', 'Primary Source', 'Anthology'].includes(categoryRaw)
        ? categoryRaw
        : 'Textbook') as BookCategory,
      error,
    });
  }
  return rows;
}

export function LibrarianImportPage() {
  const { user, pushToast } = useApp();
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string>('');

  const importMutation = useMutation({
    mutationFn: (validRows: ParsedRow[]) =>
      libraryApi.importBooks(
        validRows.map((r) => ({
          title: r.title,
          authors: r.authors,
          isbn: r.isbn,
          publisher: r.publisher,
          publicationYear: r.publicationYear,
          department: r.department,
          category: r.category,
        })),
        user.name
      ),
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      queryClient.invalidateQueries({ queryKey: ['books'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({
        title: `Imported ${count} record${count === 1 ? '' : 's'} to Pending Review`,
        tone: 'success',
      });
      setRows([]);
      setFileName('');
    },
  });

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRows(parseCsvText(text));
    };
    reader.readAsText(file);
  };

  const validRows = rows.filter((r) => !r.error);
  const errorRows = rows.filter((r) => Boolean(r.error));

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
          Batch Intake
        </p>
        <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
          Bulk Catalogue Import
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted max-w-2xl">
          Upload a CSV with columns{' '}
          <code className="font-mono text-xs bg-surface-muted px-1.5 py-0.5 rounded">
            title,authors,isbn,publisher,publicationYear,department,category
          </code>
          . Records are validated client-side before entering the Pending Review queue.
        </p>
      </header>

      <div className="rounded-[var(--radius-panel)] border border-dashed border-line-strong bg-surface p-8 text-center">
        <Upload className="h-7 w-7 text-accent mx-auto mb-3" aria-hidden="true" />
        <p className="font-serif text-xl font-medium text-ink">
          {fileName ? `Loaded: ${fileName}` : 'Select a CSV file to validate'}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Use semicolons to separate multiple authors within a cell.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-accent text-white px-4 py-2 text-sm font-medium hover:bg-accent-hover cursor-pointer transition-colors">
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Choose CSV File
            <input type="file" accept=".csv,text/csv" onChange={handleFile} className="sr-only" />
          </label>
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setFileName('sample-acquisitions.csv');
              setRows(parseCsvText(SAMPLE_CSV));
            }}
          >
            Load Sample Batch
          </Button>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Badge tone="available" dot>{validRows.length} valid</Badge>
              {errorRows.length > 0 && (
                <Badge tone="unavailable" dot>{errorRows.length} with errors</Badge>
              )}
            </div>
            <Button
              disabled={validRows.length === 0 || importMutation.isPending}
              onClick={() => importMutation.mutate(validRows)}
            >
              {importMutation.isPending ? 'Importing…' : `Import ${validRows.length} Valid Record(s)`}
            </Button>
          </div>

          <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
            <table className="w-full text-left text-sm min-w-[680px]">
              <thead>
                <tr className="border-b border-line bg-canvas/60 font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
                  <th className="py-3 px-4 font-medium">Row</th>
                  <th className="py-3 px-4 font-medium">Title / Authors</th>
                  <th className="py-3 px-4 font-medium">ISBN</th>
                  <th className="py-3 px-4 font-medium">Department</th>
                  <th className="py-3 px-4 font-medium">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {rows.map((row) => (
                  <tr key={row.line} className={row.error ? 'bg-status-unavailable-bg/30' : ''}>
                    <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">{row.line}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-ink">{row.title || '—'}</p>
                      <p className="text-xs text-ink-muted">{row.authors.join(', ') || '—'}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">{row.isbn}</td>
                    <td className="py-3 px-4 text-xs text-ink-secondary">{row.department}</td>
                    <td className="py-3 px-4">
                      {row.error ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-status-unavailable font-medium">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {row.error}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-status-available font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Ready
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
