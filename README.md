# Smart Library Book Finder AI

Premium frontend application for **Aurelia University Library**, built with React, TypeScript, Tailwind CSS v4, React Router, TanStack Query, GSAP, Recharts, and Lucide Icons.

## Current Environment Note

The workspace (`D:\Library-AI`) started empty with no existing backend service. Accordingly, the frontend is backed by a cleanly isolated in-memory demonstration dataset (`frontend/src/services/mock/` and `frontend/src/services/api.ts`). All UI badges, settings, and availability disclaimers transparently mark mock/demo data. No authentication tokens are stored in `localStorage`.

## Architecture

```
frontend/
├── src/
│   ├── app/              # App shell, router, in-memory role & toast context
│   ├── components/
│   │   ├── books/        # Editorial cloth-bound BookCover, BookCard, BookListRow
│   │   ├── common/       # Button, Badge, Modal, States, ToastRegion, WordRevealHeading
│   │   ├── layout/       # PublicLayout, SiteHeader, SiteFooter, WorkspaceSidebarLayout
│   │   └── search/       # IntelligentSearchBar (6 modes + suggestions)
│   ├── hooks/            # IntersectionObserver offscreen pause & word reveal hooks
│   ├── pages/
│   │   ├── student/      # Home, Search Results, Book Details, AI Assistant, Reading List
│   │   ├── faculty/      # Faculty Research & Course Reserves Portal
│   │   ├── librarian/    # Overview, Catalogue, Add/Edit, Import, Inventory, Validation, Processing
│   │   └── admin/        # Overview, Users, Roles, Departments, Analytics, Audit, Settings
│   ├── services/         # api.ts, libraryStore.ts, mock/catalogueData.ts, mock/seedData.ts
│   ├── styles/           # Tailwind v4 tokens, paper textures, layered shadows
│   ├── types/            # Domain TypeScript definitions
│   └── utils/            # cn, ISBN validator, APA/MLA/BibTeX formatters, CSV export
```

## Run Locally

```bash
cd frontend
pnpm install
pnpm dev
```

## Production Build

```bash
cd frontend
pnpm build
```
