# Frontend Integration Contract

This document maps the existing React frontend (`frontend/src/types/index.ts`, `frontend/src/services/api.ts`) to the versioned backend REST endpoints (`/api/v1`).

> **Note:** The frontend has **not** been modified in this milestone. Mock data in `frontend/src/services/mock/` remains intact until you explicitly wire the API client.

## Authentication Alignment

The frontend currently uses an in-memory role switcher (`frontend/src/app/AppContext.tsx`) and intentionally avoids storing auth tokens in `localStorage`.

| Concern | Backend Behavior | Recommended Frontend Integration |
|---|---|---|
| Login | `POST /api/v1/auth/login` → returns `access_token`, `expires_in`, `user` + sets `HttpOnly` cookie `library_refresh_token` | Store `access_token` **in memory only** (React context), send `credentials: 'include'` |
| Refresh | `POST /api/v1/auth/refresh` (reads `HttpOnly` cookie or JSON body) → rotates refresh token | Call automatically on `401 TOKEN_EXPIRED` |
| Logout | `POST /api/v1/auth/logout` → revokes refresh token & clears cookie | Clear in-memory access token & redirect |
| Current user | `GET /api/v1/auth/me` | Hydrate user profile & `role` on app boot |
| Registration | `POST /api/v1/auth/register` (always assigns `student`) | Student sign-up form |

## Domain Endpoint Mapping

| Frontend Service Method (`api.ts`) | Backend Endpoint | Roles Allowed | Key Differences / Adapter Notes |
|---|---|---|---|
| `getBooks()` / `getAllBooksAdmin()` | `GET /api/v1/catalogue/books` | Public (filter `approval_status=approved` for students) | Paginated `{ items, total, page, page_size }`; editions & copies are nested cleanly under `editions[]`. |
| `getBookById(id)` | `GET /api/v1/catalogue/books/{id}` | Public | Availability is derived server-side in `availability.{total_copies, available_copies, ...}`. |
| `createBook()` | `POST /api/v1/catalogue/books` | `librarian`, `admin` | Pass `initial_edition` to create the first edition/ISBN in one request. |
| `updateBook(id, patch)` | `PATCH /api/v1/catalogue/books/{id}` | `librarian`, `admin` | Supports updating authors/subjects via IDs or names. |
| *(New)* Edition management | `POST /api/v1/catalogue/books/{id}/editions`, `PATCH /api/v1/catalogue/editions/{editionId}` | `librarian`, `admin` | Needed because backend normalizes Books and Editions separately. |
| `importBooks()` | `POST /api/v1/catalogue/import/preview` & `/commit` | `librarian`, `admin` | Send `multipart/form-data` CSV file (`title,authors,isbn,publisher,publication_year,department_code,category,edition_label,accession_number`). |
| `searchBooks(filters)` | `GET /api/v1/search?q=&mode=&department_id=&category_id=&subject_id=&publisher_id=&year_min=&year_max=&available_only=` | Public | Modes supported in this milestone: `all`, `title`, `author`, `isbn`, `subject`, `category`, `publisher`. (`natural` / semantic mode deferred to AI milestone.) |
| `addCopy()` / `updateCopy()` | `POST /api/v1/inventory/copies`, `PATCH /api/v1/inventory/copies/{id}` | `librarian`, `admin` | Uses required unique `accession_number` (plus optional `barcode`). |
| *(New)* Locations | `GET/POST /api/v1/inventory/locations` | Public read / Staff write | Normalized branch/floor/section/shelf slots. |
| *(New)* Availability check | `GET /api/v1/inventory/books/{id}/availability` | Public | Real-time counts computed from `physical_copies`. |
| *(New)* Issue / Return | `POST /api/v1/borrowings/issue`, `POST /api/v1/borrowings/{id}/return` | `librarian`, `admin` | Atomic locking prevents double-issuance (`409 COPY_NOT_AVAILABLE`). |
| `requestHold()` | `POST /api/v1/reservations`, `GET /api/v1/reservations/my`, `PATCH /api/v1/reservations/{id}` | Authenticated (`ready`/`fulfilled` staff only) | Cancel own reservation allowed for patrons. |
| `getUsers()` / `createUser()` / `updateUser()` | `GET/POST /api/v1/users`, `PATCH /api/v1/users/{id}` | `admin` | Separate role lookup via `GET /api/v1/roles`. |
| `getDepartments()` / `createDepartment()` | `GET/POST /api/v1/departments`, `PATCH /api/v1/departments/{id}` | Public read / `admin` write | Code is uppercased server-side. |
| `getAuditLogs()` | `GET /api/v1/audit/logs` | `admin`, `librarian` | Paginated with `category` and `q` filters. |
| `askLibraryAssistant()` | **Not yet implemented** | — | Deferred to AI milestone; keep frontend mock explicitly labeled. |
| `getSavedBooks()` / `toggleSavedBook()` | **Future milestone** | — | Currently client-side/mock; add `saved_books` table when ready. |

## Uniform Error Envelope

All error responses (`401`, `403`, `404`, `409`, `422`) return:

```json
{
  "error": {
    "code": "DUPLICATE_ISBN",
    "message": "ISBN-13 '9780078022159' already exists in catalogue.",
    "details": null
  }
}
```
