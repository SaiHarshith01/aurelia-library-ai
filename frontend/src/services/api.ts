import { delay, libraryState, recordAudit } from '@/services/libraryStore';
import { getBookAvailability } from '@/utils/bookUtils';
import type {
  AssistantMessage,
  AuditLogEntry,
  Book,
  BookCategory,
  CopyStatus,
  CourseReadingList,
  DepartmentRecord,
  HoldRequest,
  PhysicalCopy,
  RecommendationMatch,
  SearchFilters,
  SearchMode,
  SearchResponse,
  SystemConfig,
  UserRecord,
  UserRole,
} from '@/types';

/**
 * Unified service API layer.
 * Currently backed by the isolated in-memory demo store (USE_MOCK_SERVICE = true).
 * Swap these methods to fetch() calls when connecting a production backend API.
 */
export const IS_MOCK_MODE = true;

const TECH_SHORT_TOKENS = new Set(['ai', 'ml', 'os', 'cs', 'db', 'er', '3d']);

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9+.\s-]/g, ' ')
    .split(/\s+/)
    .filter(
      (token) =>
        (token.length >= 3 || TECH_SHORT_TOKENS.has(token)) &&
        !STOP_WORDS.has(token)
    );
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'need', 'want', 'book',
  'books', 'please', 'about', 'into', 'your', 'you', 'have', 'are', 'our', 'can',
  'could', 'would', 'should', 'some', 'any', 'find', 'show', 'give', 'help',
  'preparing', 'exam', 'exams', 'examination', 'study', 'learning', 'recommend',
  'recommended', 'covering', 'cover', 'covers', 'covered', 'looking', 'which',
  'what', 'how', 'best', 'good', 'topic', 'topics', 'course', 'class', 'read',
  'reading', 'using', 'use', 'used', 'like', 'also', 'only', 'just', 'more',
  'most', 'very', 'was', 'were', 'been', 'will', 'not', 'but', 'all', 'its',
  'their', 'there', 'they', 'them', 'who', 'where', 'when', 'why', 'does',
  'now', 'right', 'available', 'shelf', 'copies', 'copy',
]);

function inferSearchIntent(query: string, mode: SearchMode): string | undefined {
  const q = query.trim();
  if (!q) return undefined;
  const cleanedIsbn = q.replace(/[-\s]/g, '');
  if (mode === 'isbn' || /^\d{10,13}$/.test(cleanedIsbn)) {
    return 'Exact ISBN lookup';
  }
  if (mode === 'natural' || q.split(/\s+/).length >= 5) {
    return 'Natural-language hybrid semantic + lexical retrieval';
  }
  if (mode === 'author') return 'Author index query';
  if (mode === 'title') return 'Title match query';
  if (mode === 'subject') return 'Subject classification filter';
  if (mode === 'department') return 'Departmental collection lookup';
  return undefined;
}

function scoreBook(book: Book, query: string, mode: SearchMode): { score: number; reasons: string[] } {
  const q = query.trim().toLowerCase();
  if (!q) return { score: book.popularityScore / 100, reasons: [] };

  const reasons = new Set<string>();
  let score = 0;

  const titleLower = `${book.title} ${book.subtitle ?? ''}`.toLowerCase();
  const authorsLower = book.authors.join(' ').toLowerCase();
  const subjectsLower = book.subjects.join(' ').toLowerCase();
  const tagsLower = book.tags.join(' ').toLowerCase();
  const deptLower = `${book.department} ${book.departmentCode}`.toLowerCase();
  const descLower = `${book.description} ${book.tableOfContents.join(' ')}`.toLowerCase();
  const cleanQueryIsbn = q.replace(/[-\s]/g, '');

  if ((mode === 'all' || mode === 'isbn') && book.isbn.includes(cleanQueryIsbn) && cleanQueryIsbn.length >= 4) {
    score += 100;
    reasons.add(`ISBN match (${book.isbn})`);
  }

  if (mode === 'title' || mode === 'all' || mode === 'natural') {
    if (titleLower.includes(q)) {
      score += 55;
      reasons.add('Direct title match');
    }
  }

  if (mode === 'author' || mode === 'all' || mode === 'natural') {
    if (authorsLower.includes(q)) {
      score += 50;
      reasons.add(`Author: ${book.authors.find((a) => a.toLowerCase().includes(q)) ?? book.authors[0]}`);
    }
  }

  if (mode === 'subject' || mode === 'all' || mode === 'natural') {
    if (subjectsLower.includes(q)) {
      score += 40;
      reasons.add('Subject classification match');
    }
  }

  if (mode === 'department' || mode === 'all' || mode === 'natural') {
    if (deptLower.includes(q)) {
      score += 36;
      reasons.add(`Department: ${book.department}`);
    }
  }

  const tokens = tokenize(q);
  for (const token of tokens) {
    if (titleLower.includes(token)) {
      score += 16;
      reasons.add(`Title mentions "${token}"`);
    }
    if (authorsLower.includes(token)) {
      score += 14;
      reasons.add('Author match');
    }
    if (subjectsLower.includes(token)) {
      score += 15;
      reasons.add(`Subject: ${book.subjects.find((s) => s.toLowerCase().includes(token)) ?? token}`);
    }
    if (tagsLower.includes(token)) {
      score += 12;
      reasons.add(`Topic tag: ${token}`);
    }
    if (descLower.includes(token)) {
      score += 8;
      if (reasons.size < 4) {
        reasons.add(`Covers "${token}"`);
      }
    }
    if (token === 'beginner' || token === 'beginner-friendly' || token === 'intro' || token === 'introduction') {
      if (book.level === 'Introductory') {
        score += 18;
        reasons.add('Introductory level');
      }
    }
    if (token === 'practical' || token === 'examples' || token === 'hands-on') {
      if (tagsLower.includes('practical') || tagsLower.includes('python') || titleLower.includes('hands-on')) {
        score += 14;
        reasons.add('Practical lab examples');
      }
    }
  }

  // Slight boost for popularity when scores tie
  if (score > 0) {
    score += book.popularityScore * 0.05;
  }

  return {
    score: Math.round(score * 10) / 10,
    reasons: Array.from(reasons).slice(0, 3),
  };
}

function buildFacets(books: Book[]) {
  const deptMap = new Map<string, number>();
  const subjMap = new Map<string, number>();
  const catMap = new Map<BookCategory, number>();
  const authorMap = new Map<string, number>();

  for (const book of books) {
    deptMap.set(book.department, (deptMap.get(book.department) ?? 0) + 1);
    catMap.set(book.category, (catMap.get(book.category) ?? 0) + 1);
    for (const subject of book.subjects) {
      subjMap.set(subject, (subjMap.get(subject) ?? 0) + 1);
    }
    for (const author of book.authors) {
      authorMap.set(author, (authorMap.get(author) ?? 0) + 1);
    }
  }

  return {
    departments: Array.from(deptMap.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value)),
    subjects: Array.from(subjMap.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    categories: Array.from(catMap.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count),
    authors: Array.from(authorMap.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value)),
  };
}

export const libraryApi = {
  // ---------------- Public Catalogue ----------------
  async getBooks(includeUnpublished = false): Promise<Book[]> {
    await delay(80);
    const list = includeUnpublished
      ? libraryState.books
      : libraryState.books.filter((b) => b.approvalStatus === 'approved' || b.approvalStatus === 'pending_review');
    return structuredClone(list);
  },

  async getAllBooksAdmin(): Promise<Book[]> {
    await delay(80);
    return structuredClone(libraryState.books);
  },

  async getBookById(id: string): Promise<Book | null> {
    await delay(90);
    const found = libraryState.books.find((b) => b.id === id);
    if (!found) return null;
    // Track recently viewed (keep max 8, unique)
    libraryState.recentlyViewedIds = [
      id,
      ...libraryState.recentlyViewedIds.filter((existing) => existing !== id),
    ].slice(0, 8);
    return structuredClone(found);
  },

  async searchBooks(filters: SearchFilters): Promise<SearchResponse> {
    await delay(140);
    const baseBooks = libraryState.books.filter((b) => b.approvalStatus !== 'archived');

    let matched = baseBooks
      .map((book) => {
        const { score, reasons } = scoreBook(book, filters.query, filters.mode);
        return { book, relevanceScore: score, matchReasons: reasons };
      })
      .filter((item) => {
        if (filters.query.trim() && item.relevanceScore <= 0) return false;
        if (filters.departments.length > 0 && !filters.departments.includes(item.book.department)) {
          return false;
        }
        if (
          filters.subjects.length > 0 &&
          !item.book.subjects.some((s) => filters.subjects.includes(s))
        ) {
          return false;
        }
        if (
          filters.authors.length > 0 &&
          !item.book.authors.some((a) => filters.authors.includes(a))
        ) {
          return false;
        }
        if (filters.categories.length > 0 && !filters.categories.includes(item.book.category)) {
          return false;
        }
        if (filters.yearMin && item.book.publicationYear < filters.yearMin) return false;
        if (filters.yearMax && item.book.publicationYear > filters.yearMax) return false;
        if (filters.availability === 'available') {
          if (getBookAvailability(item.book).available === 0) return false;
        }
        if (filters.availability === 'ebook') {
          if (!item.book.isEbookAvailable) return false;
        }
        return true;
      });

    matched = matched.sort((a, b) => {
      switch (filters.sort) {
        case 'newest':
          return b.book.publicationYear - a.book.publicationYear;
        case 'oldest':
          return a.book.publicationYear - b.book.publicationYear;
        case 'title_asc':
          return a.book.title.localeCompare(b.book.title);
        case 'availability':
          return getBookAvailability(b.book).available - getBookAvailability(a.book).available;
        case 'relevance':
        default:
          return b.relevanceScore - a.relevanceScore || b.book.popularityScore - a.book.popularityScore;
      }
    });

    return {
      items: structuredClone(matched),
      total: matched.length,
      query: filters.query,
      mode: filters.mode,
      interpretedIntent: inferSearchIntent(filters.query, filters.mode),
      facets: buildFacets(baseBooks),
    };
  },

  async getSuggestions(query: string): Promise<{ label: string; type: string; bookId?: string }[]> {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [
        { label: 'Beginner-friendly machine learning with Python examples', type: 'Natural language' },
        { label: 'Database normalization, indexing and transactions', type: 'Natural language' },
        { label: 'Introduction to Linear Algebra', type: 'Title' },
        { label: '9780078022159', type: 'ISBN' },
      ];
    }

    const suggestions: { label: string; type: string; bookId?: string }[] = [];
    for (const book of libraryState.books) {
      if (book.title.toLowerCase().includes(q)) {
        suggestions.push({ label: book.title, type: 'Title', bookId: book.id });
      }
      if (book.isbn.includes(q.replace(/[-\s]/g, ''))) {
        suggestions.push({ label: `${book.isbn} — ${book.title}`, type: 'ISBN', bookId: book.id });
      }
      for (const author of book.authors) {
        if (author.toLowerCase().includes(q)) {
          suggestions.push({ label: author, type: 'Author' });
        }
      }
      for (const subject of book.subjects) {
        if (subject.toLowerCase().includes(q)) {
          suggestions.push({ label: subject, type: 'Subject' });
        }
      }
    }

    const seen = new Set<string>();
    return suggestions.filter((s) => {
      const key = `${s.type}:${s.label}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 7);
  },

  // ---------------- Saved & Recent ----------------
  async getSavedBooks(): Promise<Book[]> {
    await delay(60);
    return structuredClone(
      libraryState.savedBookIds
        .map((id) => libraryState.books.find((b) => b.id === id))
        .filter((b): b is Book => Boolean(b))
    );
  },

  async getRecentlyViewedBooks(): Promise<Book[]> {
    await delay(60);
    return structuredClone(
      libraryState.recentlyViewedIds
        .map((id) => libraryState.books.find((b) => b.id === id))
        .filter((b): b is Book => Boolean(b))
    );
  },

  async toggleSavedBook(bookId: string): Promise<{ saved: boolean; savedIds: string[] }> {
    await delay(60);
    const exists = libraryState.savedBookIds.includes(bookId);
    if (exists) {
      libraryState.savedBookIds = libraryState.savedBookIds.filter((id) => id !== bookId);
    } else {
      libraryState.savedBookIds = [bookId, ...libraryState.savedBookIds];
    }
    return { saved: !exists, savedIds: [...libraryState.savedBookIds] };
  },

  async requestHold(
    bookId: string,
    pickupBranch: string,
    userName: string,
    actorRole: UserRole
  ): Promise<HoldRequest> {
    await delay(180);
    const book = libraryState.books.find((b) => b.id === bookId);
    if (!book) throw new Error('Book record not found in catalogue.');

    const hold: HoldRequest = {
      id: `hold-${Date.now()}`,
      bookId,
      bookTitle: book.title,
      userId: 'usr-current',
      userName,
      pickupBranch,
      requestedAt: new Date().toISOString().slice(0, 10),
      status: 'pending',
    };
    libraryState.holds.unshift(hold);
    recordAudit(
      userName,
      actorRole,
      'Requested reserve hold',
      book.title,
      'hold',
      `Pickup requested at ${pickupBranch} (demo queue).`
    );
    return structuredClone(hold);
  },

  // ---------------- Grounded AI Recommendations ----------------
  async askLibraryAssistant(prompt: string): Promise<AssistantMessage> {
    await delay(420);
    const cleaned = prompt.trim();
    if (!cleaned) {
      throw new Error('Please enter a topic, course goal, or research question.');
    }

    const activeBooks = libraryState.books.filter((b) => b.approvalStatus !== 'archived');
    const tokens = tokenize(cleaned);

    const scored = activeBooks
      .map((book) => {
        const { score } = scoreBook(book, cleaned, 'natural');
        const searchable = `${book.title} ${book.subtitle ?? ''} ${book.subjects.join(' ')} ${book.tags.join(' ')} ${book.description} ${book.tableOfContents.join(' ')}`.toLowerCase();
        const coveredTopics = tokens.filter((t) => searchable.includes(t));
        const chapterMatch = book.tableOfContents.find((ch) =>
          tokens.some((t) => ch.toLowerCase().includes(t))
        );
        return { book, score, coveredTopics: Array.from(new Set(coveredTopics)), chapterMatch };
      })
      .filter((item) => item.score > 10)
      .sort((a, b) => b.score - a.score)
      .slice(0, libraryState.config.aiMaxRecommendations);

    const recommendations: RecommendationMatch[] = scored.map((entry, idx) => {
      const avail = getBookAvailability(entry.book);
      const topicSummary =
        entry.coveredTopics.length > 0
          ? entry.coveredTopics.slice(0, 4).join(', ')
          : entry.book.subjects.slice(0, 2).join(' and ');

      return {
        book: structuredClone(entry.book),
        confidence: idx === 0 && entry.score >= 45 ? 'Strong match' : idx < 3 ? 'Relevant' : 'Supplementary',
        whyItMatches: `Selected from the ${entry.book.department} catalogue because it directly addresses ${topicSummary} at an ${entry.book.level.toLowerCase()} level. Currently ${avail.label.toLowerCase()} (${avail.primaryLocation}).`,
        coveredTopics:
          entry.coveredTopics.length > 0
            ? entry.coveredTopics.slice(0, 4)
            : entry.book.subjects.slice(0, 3),
        suggestedChapter: entry.chapterMatch ?? entry.book.tableOfContents[0],
      };
    });

    const relatedSubjects = Array.from(
      new Set(recommendations.flatMap((r) => r.book.subjects))
    ).slice(0, 5);

    if (recommendations.length === 0) {
      return {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        content:
          'I searched the active demo catalogue and could not find a strongly grounded match for that phrasing. Rather than inventing titles, here are broader subject queries you can try.',
        recommendations: [],
        relatedSubjects: ['Database Management', 'Machine Learning', 'Linear Algebra', 'Distributed Systems', 'World History'],
        followUpQuestions: [
          'Recommend books for database normalization, indexing, and transactions.',
          'What beginner-friendly Python machine learning texts are available now?',
          'Which linear algebra references support data science coursework?',
        ],
      };
    }

    const intro =
      recommendations.length === 1
        ? `I found 1 catalogue title directly grounded in your query. Every metadata field and copy status below reflects the live demo catalogue.`
        : `I found ${recommendations.length} catalogue titles matched against titles, subject headings, chapter outlines, and availability records. No books or metadata are fabricated.`;

    const followUpQuestions = [
      recommendations[0]?.book.level === 'Introductory'
        ? `Show more advanced follow-ups after ${recommendations[0].book.title}.`
        : `Are there introductory companions for ${recommendations[0]?.book.subjects[0] ?? 'this subject'}?`,
      `Which of these have copies available right now at Engineering & Computing Wing?`,
      `Compare the scope of the top ${Math.min(2, recommendations.length)} recommendations.`,
    ];

    return {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toISOString(),
      content: intro,
      recommendations,
      relatedSubjects,
      followUpQuestions,
    };
  },

  // ---------------- Faculty Reading Lists ----------------
  async getReadingLists(): Promise<CourseReadingList[]> {
    await delay(90);
    return structuredClone(libraryState.readingLists);
  },

  // ---------------- Librarian Catalogue & Inventory ----------------
  async createBook(
    payload: Omit<Book, 'id' | 'addedAt' | 'popularityScore' | 'metadataIssues'>,
    actorName: string
  ): Promise<Book> {
    await delay(180);
    const issues: string[] = [];
    if (!payload.description.trim()) issues.push('Abstract / description is empty');
    if (payload.copies.length === 0) issues.push('No physical copies assigned to shelf');

    const newBook: Book = {
      ...payload,
      id: `bk-${Date.now()}`,
      addedAt: new Date().toISOString().slice(0, 10),
      popularityScore: 60,
      metadataIssues: issues,
      approvalStatus: issues.length > 0 ? 'needs_metadata' : payload.approvalStatus,
    };
    libraryState.books.unshift(newBook);
    recordAudit(
      actorName,
      'librarian',
      'Added catalogue title',
      `${newBook.title} (ISBN ${newBook.isbn})`,
      'catalogue',
      `Assigned to ${newBook.department} with ${newBook.copies.length} copy record(s).`
    );
    return structuredClone(newBook);
  },

  async updateBook(id: string, patch: Partial<Book>, actorName: string): Promise<Book> {
    await delay(160);
    const idx = libraryState.books.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Book not found.');
    const updated: Book = {
      ...libraryState.books[idx],
      ...patch,
      id,
    };
    libraryState.books[idx] = updated;
    recordAudit(
      actorName,
      'librarian',
      'Updated metadata',
      `${updated.title} (${updated.isbn})`,
      'catalogue',
      `Status: ${updated.approvalStatus}, Stage: ${updated.processingStage}.`
    );
    return structuredClone(updated);
  },

  async bulkUpdateApproval(
    ids: string[],
    status: Book['approvalStatus'],
    actorName: string
  ): Promise<number> {
    await delay(180);
    let count = 0;
    for (const book of libraryState.books) {
      if (ids.includes(book.id)) {
        book.approvalStatus = status;
        if (status === 'approved') {
          book.processingStage = 'published';
          book.metadataIssues = [];
        }
        count += 1;
      }
    }
    recordAudit(
      actorName,
      'librarian',
      `Bulk status → ${status}`,
      `${count} catalogue record(s)`,
      'catalogue',
      `Applied to IDs: ${ids.slice(0, 4).join(', ')}${ids.length > 4 ? '…' : ''}`
    );
    return count;
  },

  async updateCopy(
    bookId: string,
    copyId: string,
    patch: Partial<PhysicalCopy>,
    actorName: string
  ): Promise<Book> {
    await delay(120);
    const book = libraryState.books.find((b) => b.id === bookId);
    if (!book) throw new Error('Book not found.');
    const copy = book.copies.find((c) => c.id === copyId);
    if (!copy) throw new Error('Copy not found.');
    Object.assign(copy, patch, { lastScannedAt: new Date().toISOString().slice(0, 10) });
    recordAudit(
      actorName,
      'librarian',
      'Updated physical copy',
      `${copy.barcode} · ${book.title}`,
      'inventory',
      `Status: ${copy.status}, Shelf: ${copy.shelfCode}.`
    );
    return structuredClone(book);
  },

  async addCopy(
    bookId: string,
    copyInput: { campusBranch: string; floor: string; section: string; shelfCode: string; status: CopyStatus },
    actorName: string
  ): Promise<Book> {
    await delay(130);
    const book = libraryState.books.find((b) => b.id === bookId);
    if (!book) throw new Error('Book not found.');
    const barcode = `AUR-${book.departmentCode}-${Math.floor(100000 + Math.random() * 899999)}`;
    book.copies.push({
      id: `cp-${Date.now()}`,
      bookId,
      barcode,
      campusBranch: copyInput.campusBranch,
      floor: copyInput.floor,
      section: copyInput.section,
      shelfCode: copyInput.shelfCode,
      status: copyInput.status,
      condition: 'Fine',
      lastScannedAt: new Date().toISOString().slice(0, 10),
    });
    book.metadataIssues = book.metadataIssues.filter(
      (i) => !i.toLowerCase().includes('no physical copies')
    );
    recordAudit(
      actorName,
      'librarian',
      'Added physical copy',
      `${barcode} · ${book.title}`,
      'inventory',
      `Shelved at ${copyInput.campusBranch} (${copyInput.shelfCode}).`
    );
    return structuredClone(book);
  },

  async importBooks(
    records: {
      title: string;
      authors: string[];
      isbn: string;
      publisher: string;
      publicationYear: number;
      department: string;
      category: BookCategory;
    }[],
    actorName: string
  ): Promise<number> {
    await delay(240);
    const palettes: Book['coverPalette'][] = ['teal', 'indigo', 'ochre', 'sage', 'charcoal', 'umber', 'botanical', 'oxblood'];
    let imported = 0;
    for (const rec of records) {
      const dept = libraryState.departments.find(
        (d) => d.name.toLowerCase() === rec.department.toLowerCase() || d.code.toLowerCase() === rec.department.toLowerCase()
      );
      libraryState.books.unshift({
        id: `bk-imp-${Date.now()}-${imported}`,
        title: rec.title,
        authors: rec.authors,
        isbn: rec.isbn,
        publisher: rec.publisher,
        publicationYear: rec.publicationYear,
        edition: '1st Edition',
        pages: 0,
        language: 'English',
        callNumber: `${dept?.code ?? 'GEN'}.${rec.publicationYear}`,
        category: rec.category,
        department: dept?.name ?? rec.department,
        departmentCode: dept?.code ?? 'GEN',
        subjects: [dept?.name ?? 'General Collection'],
        tags: ['imported'],
        description: 'Imported via bulk catalogue intake. Awaiting full abstract review.',
        level: 'Intermediate',
        tableOfContents: [],
        coverPalette: palettes[imported % palettes.length],
        imprintLabel: 'Bulk Intake',
        addedAt: new Date().toISOString().slice(0, 10),
        popularityScore: 50,
        approvalStatus: 'pending_review',
        processingStage: 'cataloging',
        metadataIssues: ['Abstract pending librarian verification'],
        isEbookAvailable: false,
        copies: [],
      });
      imported += 1;
    }
    recordAudit(
      actorName,
      'librarian',
      'Bulk catalogue import',
      `${imported} record(s)`,
      'import',
      'Records staged in Pending Review queue.'
    );
    return imported;
  },

  // ---------------- Admin ----------------
  async getUsers(): Promise<UserRecord[]> {
    await delay(90);
    return structuredClone(libraryState.users);
  },

  async createUser(user: Omit<UserRecord, 'id' | 'loansActive' | 'savedCount' | 'lastActive'>, actor: string): Promise<UserRecord> {
    await delay(140);
    const created: UserRecord = {
      ...user,
      id: `usr-${Date.now()}`,
      loansActive: 0,
      savedCount: 0,
      lastActive: new Date().toISOString().slice(0, 10),
    };
    libraryState.users.unshift(created);
    recordAudit(actor, 'admin', 'Provisioned user account', `${created.name} (${created.role})`, 'access', created.email);
    return structuredClone(created);
  },

  async updateUser(id: string, patch: Partial<UserRecord>, actor: string): Promise<UserRecord> {
    await delay(120);
    const user = libraryState.users.find((u) => u.id === id);
    if (!user) throw new Error('User not found.');
    Object.assign(user, patch);
    recordAudit(actor, 'admin', 'Updated user record', `${user.name}`, 'access', `Role: ${user.role}, Status: ${user.status}.`);
    return structuredClone(user);
  },

  async getDepartments(): Promise<DepartmentRecord[]> {
    await delay(80);
    return structuredClone(libraryState.departments);
  },

  async createDepartment(dept: Omit<DepartmentRecord, 'id'>, actor: string): Promise<DepartmentRecord> {
    await delay(130);
    const created: DepartmentRecord = { ...dept, id: `dept-${Date.now()}` };
    libraryState.departments.push(created);
    recordAudit(actor, 'admin', 'Created department', `${created.code} · ${created.name}`, 'system', created.facultyName);
    return structuredClone(created);
  },

  async getAuditLogs(): Promise<AuditLogEntry[]> {
    await delay(80);
    return structuredClone(libraryState.auditLogs);
  },

  async getSystemConfig(): Promise<SystemConfig> {
    await delay(70);
    return structuredClone(libraryState.config);
  },

  async updateSystemConfig(patch: Partial<SystemConfig>, actor: string): Promise<SystemConfig> {
    await delay(150);
    libraryState.config = { ...libraryState.config, ...patch };
    recordAudit(actor, 'admin', 'Updated system policy', 'Library Configuration', 'system', Object.keys(patch).join(', '));
    return structuredClone(libraryState.config);
  },

  async getHolds(): Promise<HoldRequest[]> {
    await delay(70);
    return structuredClone(libraryState.holds);
  },
};
