import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from '@/app/AppContext';
import { ToastRegion } from '@/components/common/ToastRegion';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { AdminAnalyticsPage } from '@/pages/admin/AdminAnalyticsPage';
import { AdminAuditPage } from '@/pages/admin/AdminAuditPage';
import { AdminDepartmentsPage } from '@/pages/admin/AdminDepartmentsPage';
import { AdminLayout } from '@/pages/admin/AdminLayout';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminRolesPage } from '@/pages/admin/AdminRolesPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { FacultyDashboardPage } from '@/pages/faculty/FacultyDashboardPage';
import { LibrarianBookFormPage } from '@/pages/librarian/LibrarianBookFormPage';
import { LibrarianCataloguePage } from '@/pages/librarian/LibrarianCataloguePage';
import { LibrarianImportPage } from '@/pages/librarian/LibrarianImportPage';
import { LibrarianInventoryPage } from '@/pages/librarian/LibrarianInventoryPage';
import { LibrarianLayout } from '@/pages/librarian/LibrarianLayout';
import { LibrarianOverviewPage } from '@/pages/librarian/LibrarianOverviewPage';
import { LibrarianProcessingPage } from '@/pages/librarian/LibrarianProcessingPage';
import { LibrarianValidationPage } from '@/pages/librarian/LibrarianValidationPage';
import { AIAssistantPage } from '@/pages/student/AIAssistantPage';
import { BookDetailsPage } from '@/pages/student/BookDetailsPage';
import { SavedBooksPage } from '@/pages/student/SavedBooksPage';
import { SearchResultsPage } from '@/pages/student/SearchResultsPage';
import { StudentHomePage } from '@/pages/student/StudentHomePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Student & Faculty public discovery shell */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<StudentHomePage />} />
              <Route path="/search" element={<SearchResultsPage />} />
              <Route path="/books/:id" element={<BookDetailsPage />} />
              <Route path="/assistant" element={<AIAssistantPage />} />
              <Route path="/saved" element={<SavedBooksPage />} />
              <Route path="/faculty" element={<FacultyDashboardPage />} />
            </Route>

            {/* Librarian workspace shell */}
            <Route path="/librarian" element={<LibrarianLayout />}>
              <Route index element={<LibrarianOverviewPage />} />
              <Route path="catalogue" element={<LibrarianCataloguePage />} />
              <Route path="books/new" element={<LibrarianBookFormPage />} />
              <Route path="books/:id/edit" element={<LibrarianBookFormPage />} />
              <Route path="import" element={<LibrarianImportPage />} />
              <Route path="inventory" element={<LibrarianInventoryPage />} />
              <Route path="validation" element={<LibrarianValidationPage />} />
              <Route path="processing" element={<LibrarianProcessingPage />} />
            </Route>

            {/* Administrator workspace shell */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="roles" element={<AdminRolesPage />} />
              <Route path="departments" element={<AdminDepartmentsPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastRegion />
        </BrowserRouter>
      </AppProvider>
    </QueryClientProvider>
  );
}
