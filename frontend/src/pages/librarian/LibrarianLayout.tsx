import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  FilePlus2,
  GitBranch,
  LayoutDashboard,
  Upload,
} from 'lucide-react';
import { WorkspaceSidebarLayout, type SidebarNavItem } from '@/components/layout/WorkspaceSidebarLayout';
import { libraryApi } from '@/services/api';

export function LibrarianLayout() {
  const booksQuery = useQuery({
    queryKey: ['admin-books'],
    queryFn: () => libraryApi.getAllBooksAdmin(),
  });

  const books = booksQuery.data ?? [];
  const pendingCount = books.filter(
    (b) => b.approvalStatus === 'pending_review' || b.approvalStatus === 'needs_metadata'
  ).length;
  const issueCount = books.filter((b) => b.metadataIssues.length > 0).length;

  const items: SidebarNavItem[] = [
    { to: '/librarian', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/librarian/catalogue', label: 'Book Catalogue', icon: BookOpen, badge: books.length },
    { to: '/librarian/books/new', label: 'Add New Book', icon: FilePlus2 },
    { to: '/librarian/import', label: 'Bulk Import', icon: Upload },
    { to: '/librarian/inventory', label: 'Copy Inventory', icon: Boxes },
    { to: '/librarian/validation', label: 'Metadata Validation', icon: AlertTriangle, badge: issueCount },
    { to: '/librarian/processing', label: 'Processing Status', icon: GitBranch, badge: pendingCount },
  ];

  return (
    <WorkspaceSidebarLayout
      workspaceTitle="Librarian Desk"
      workspaceSubtitle="Cataloging & Holdings"
      items={items}
    />
  );
}
