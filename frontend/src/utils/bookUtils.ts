import type { Book, CopyStatus } from '@/types';

export interface AvailabilitySummary {
  total: number;
  available: number;
  checkedOut: number;
  reserved: number;
  inRepair: number;
  lost: number;
  label: string;
  tone: 'available' | 'limited' | 'unavailable';
  primaryLocation: string;
}

export function getBookAvailability(book: Book): AvailabilitySummary {
  const counts = book.copies.reduce(
    (acc, copy) => {
      acc[copy.status] = (acc[copy.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<CopyStatus, number>
  );

  const total = book.copies.length;
  const available = counts.available ?? 0;
  const checkedOut = counts.checked_out ?? 0;
  const reserved = counts.reserved ?? 0;
  const inRepair = counts.in_repair ?? 0;
  const lost = counts.lost ?? 0;

  let label = 'No physical copies';
  let tone: AvailabilitySummary['tone'] = 'unavailable';

  if (total === 0) {
    label = book.isEbookAvailable ? 'Digital access only' : 'On order';
    tone = book.isEbookAvailable ? 'limited' : 'unavailable';
  } else if (available > 1) {
    label = `${available} of ${total} available`;
    tone = 'available';
  } else if (available === 1) {
    label = `1 of ${total} available`;
    tone = 'limited';
  } else if (checkedOut > 0 || reserved > 0) {
    label = total === 1 ? '1 copy loaned' : `All ${total} copies loaned`;
    tone = 'unavailable';
  } else {
    label = 'Temporarily unavailable';
    tone = 'unavailable';
  }

  const firstAvailable = book.copies.find((c) => c.status === 'available') ?? book.copies[0];
  const primaryLocation = firstAvailable
    ? `${firstAvailable.campusBranch} · ${firstAvailable.shelfCode}`
    : book.isEbookAvailable
      ? 'University Digital Repository'
      : 'Acquisitions Processing';

  return {
    total,
    available,
    checkedOut,
    reserved,
    inRepair,
    lost,
    label,
    tone,
    primaryLocation,
  };
}

export function formatAuthors(authors: string[]): string {
  if (authors.length === 0) return 'Unknown Author';
  if (authors.length === 1) return authors[0];
  if (authors.length === 2) return `${authors[0]} & ${authors[1]}`;
  return `${authors[0]}, ${authors[1]} et al.`;
}

export function formatCopyStatus(status: CopyStatus): string {
  switch (status) {
    case 'available':
      return 'Available';
    case 'checked_out':
      return 'Checked out';
    case 'reserved':
      return 'Reserved';
    case 'in_repair':
      return 'In repair';
    case 'lost':
      return 'Lost';
  }
}

export function formatCitation(book: Book, style: 'APA' | 'MLA' | 'BibTeX'): string {
  const firstAuthor = book.authors[0] ?? 'Unknown';
  const lastParts = firstAuthor.split(' ');
  const lastName = lastParts[lastParts.length - 1] ?? firstAuthor;
  const fullTitle = book.subtitle ? `${book.title}: ${book.subtitle}` : book.title;

  if (style === 'APA') {
    const authorsApa = book.authors
      .map((name) => {
        const parts = name.trim().split(' ');
        if (parts.length < 2) return name;
        const last = parts.pop();
        const initials = parts.map((p) => `${p[0]}.`).join(' ');
        return `${last}, ${initials}`;
      })
      .join(', ');
    return `${authorsApa} (${book.publicationYear}). ${fullTitle} (${book.edition}). ${book.publisher}. ISBN ${book.isbn}.`;
  }

  if (style === 'MLA') {
    return `${firstAuthor}${book.authors.length > 1 ? ', et al.' : ''}. ${fullTitle}. ${book.edition}, ${book.publisher}, ${book.publicationYear}.`;
  }

  const citeKey = `${lastName.toLowerCase().replace(/[^a-z]/g, '')}${book.publicationYear}`;
  return `@book{${citeKey},
  title     = {${fullTitle}},
  author    = {${book.authors.join(' and ')}},
  year      = {${book.publicationYear}},
  publisher = {${book.publisher}},
  edition   = {${book.edition}},
  isbn      = {${book.isbn}}
}`;
}

export function isValidIsbn(raw: string): boolean {
  const cleaned = raw.replace(/[-\s]/g, '').toUpperCase();
  if (/^\d{13}$/.test(cleaned)) {
    let sum = 0;
    for (let i = 0; i < 12; i += 1) {
      sum += Number(cleaned[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return check === Number(cleaned[12]);
  }
  if (/^\d{9}[\dX]$/.test(cleaned)) {
    let sum = 0;
    for (let i = 0; i < 10; i += 1) {
      const value = cleaned[i] === 'X' ? 10 : Number(cleaned[i]);
      sum += value * (10 - i);
    }
    return sum % 11 === 0;
  }
  return false;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function downloadCsv(filename: string, rows: Record<string, string | number | boolean>[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
