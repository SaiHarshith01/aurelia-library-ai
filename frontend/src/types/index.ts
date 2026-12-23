export type UserRole = 'student' | 'faculty' | 'librarian' | 'admin';

export type CopyStatus =
  | 'available'
  | 'checked_out'
  | 'reserved'
  | 'in_repair'
  | 'lost';

export type ApprovalStatus =
  | 'approved'
  | 'pending_review'
  | 'needs_metadata'
  | 'archived';

export type ProcessingStage =
  | 'ordered'
  | 'received'
  | 'cataloging'
  | 'shelved'
  | 'published';

export type BookCategory =
  | 'Textbook'
  | 'Monograph'
  | 'Reference'
  | 'Research Handbook'
  | 'Primary Source'
  | 'Anthology';

export type SearchMode =
  | 'all'
  | 'natural'
  | 'title'
  | 'author'
  | 'isbn'
  | 'subject'
  | 'department';

export type CoverPaletteKey =
  | 'teal'
  | 'ochre'
  | 'indigo'
  | 'oxblood'
  | 'sage'
  | 'charcoal'
  | 'botanical'
  | 'umber';

export interface PhysicalCopy {
  id: string;
  bookId: string;
  barcode: string;
  campusBranch: string;
  floor: string;
  section: string;
  shelfCode: string;
  status: CopyStatus;
  dueDate?: string;
  condition: 'Fine' | 'Good' | 'Fair' | 'Damaged';
  lastScannedAt: string;
}

export interface Book {
  id: string;
  title: string;
  subtitle?: string;
  authors: string[];
  isbn: string;
  publisher: string;
  publicationYear: number;
  edition: string;
  pages: number;
  language: string;
  callNumber: string;
  category: BookCategory;
  department: string;
  departmentCode: string;
  subjects: string[];
  tags: string[];
  description: string;
  level: 'Introductory' | 'Intermediate' | 'Advanced' | 'Graduate';
  tableOfContents: string[];
  coverPalette: CoverPaletteKey;
  imprintLabel: string;
  addedAt: string;
  popularityScore: number;
  approvalStatus: ApprovalStatus;
  processingStage: ProcessingStage;
  metadataIssues: string[];
  featuredCollection?: string;
  copies: PhysicalCopy[];
  isEbookAvailable: boolean;
}

export interface SearchFilters {
  query: string;
  mode: SearchMode;
  departments: string[];
  subjects: string[];
  authors: string[];
  yearMin?: number;
  yearMax?: number;
  availability: 'all' | 'available' | 'ebook';
  categories: BookCategory[];
  sort: 'relevance' | 'newest' | 'oldest' | 'title_asc' | 'availability';
}

export interface SearchResultItem {
  book: Book;
  relevanceScore: number;
  matchReasons: string[];
}

export interface SearchResponse {
  items: SearchResultItem[];
  total: number;
  query: string;
  mode: SearchMode;
  interpretedIntent?: string;
  facets: {
    departments: { value: string; count: number }[];
    subjects: { value: string; count: number }[];
    categories: { value: BookCategory; count: number }[];
    authors: { value: string; count: number }[];
  };
}

export interface RecommendationMatch {
  book: Book;
  confidence: 'Strong match' | 'Relevant' | 'Supplementary';
  whyItMatches: string;
  coveredTopics: string[];
  suggestedChapter?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  recommendations?: RecommendationMatch[];
  relatedSubjects?: string[];
  followUpQuestions?: string[];
  error?: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  status: 'active' | 'invited' | 'suspended';
  academicId: string;
  loansActive: number;
  savedCount: number;
  lastActive: string;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  facultyName: string;
  liaisonLibrarian: string;
  building: string;
  activeCourses: number;
  status: 'active' | 'review';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: UserRole;
  action: string;
  target: string;
  category: 'catalogue' | 'inventory' | 'access' | 'hold' | 'system' | 'import';
  detail: string;
}

export interface SystemConfig {
  defaultLoanDaysStudent: number;
  defaultLoanDaysFaculty: number;
  maxRenewals: number;
  holdExpiryHours: number;
  aiGroundingStrict: boolean;
  aiMaxRecommendations: number;
  semanticSearchWeight: number;
  keywordSearchWeight: number;
  requireIsbnValidation: boolean;
  autoFlagMissingAbstract: boolean;
  apiBaseUrl: string;
  useMockService: boolean;
}

export interface HoldRequest {
  id: string;
  bookId: string;
  bookTitle: string;
  userId: string;
  userName: string;
  pickupBranch: string;
  requestedAt: string;
  status: 'pending' | 'ready' | 'cancelled';
}

export interface CourseReadingList {
  id: string;
  courseCode: string;
  courseTitle: string;
  term: string;
  instructor: string;
  department: string;
  enrolledCount: number;
  bookIds: string[];
  notes: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}
