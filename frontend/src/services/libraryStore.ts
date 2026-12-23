import { INITIAL_BOOKS } from '@/services/mock/catalogueData';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_DEPARTMENTS,
  INITIAL_HOLDS,
  INITIAL_READING_LISTS,
  INITIAL_SYSTEM_CONFIG,
  INITIAL_USERS,
} from '@/services/mock/seedData';
import type {
  AuditLogEntry,
  Book,
  CourseReadingList,
  DepartmentRecord,
  HoldRequest,
  SystemConfig,
  UserRecord,
  UserRole,
} from '@/types';

/**
 * Isolated in-memory development store.
 * Never persists sensitive credentials or auth tokens in localStorage.
 * Every mutation updates the live store and records an honest audit entry.
 */
interface LibraryState {
  books: Book[];
  departments: DepartmentRecord[];
  users: UserRecord[];
  readingLists: CourseReadingList[];
  auditLogs: AuditLogEntry[];
  holds: HoldRequest[];
  config: SystemConfig;
  savedBookIds: string[];
  recentlyViewedIds: string[];
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export const libraryState: LibraryState = {
  books: clone(INITIAL_BOOKS),
  departments: clone(INITIAL_DEPARTMENTS),
  users: clone(INITIAL_USERS),
  readingLists: clone(INITIAL_READING_LISTS),
  auditLogs: clone(INITIAL_AUDIT_LOGS),
  holds: clone(INITIAL_HOLDS),
  config: clone(INITIAL_SYSTEM_CONFIG),
  savedBookIds: ['bk-db-01', 'bk-ml-01', 'bk-stat-01'],
  recentlyViewedIds: ['bk-ds-01', 'bk-math-01', 'bk-phil-01'],
};

export function recordAudit(
  actor: string,
  actorRole: UserRole,
  action: string,
  target: string,
  category: AuditLogEntry['category'],
  detail: string
): AuditLogEntry {
  const entry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    actor,
    actorRole,
    action,
    target,
    category,
    detail,
  };
  libraryState.auditLogs.unshift(entry);
  return entry;
}

export function delay(ms = 140): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
