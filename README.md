# Smart Library Book Finder AI

An intelligent, role-based digital library management and book discovery platform designed to help students, faculty, librarians, and administrators manage and discover academic resources efficiently.

**Project Status:** Backend foundation completed and tested. Real academic dataset integration is the next milestone.

---

## 1. Project Overview

Smart Library Book Finder AI aims to combine traditional library management with intelligent book discovery and recommendations.

The system is being designed for university-scale usage, supporting multiple academic departments, physical book inventory, user management, borrowing, reservations, and eventually AI-powered semantic search and recommendations.

### Vision

- Help students discover relevant academic books.
- Allow librarians to manage books, editions, and physical copies.
- Provide faculty with useful academic resource discovery.
- Give administrators control over users, roles, departments, and analytics.
- Introduce AI-based natural-language search and grounded recommendations.
- Maintain reliable inventory and borrowing records.
- Support privacy-aware hybrid AI deployment.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Backend | Python, FastAPI |
| Database | PostgreSQL 16 |
| ORM | SQLAlchemy |
| Database migrations | Alembic |
| Validation | Pydantic |
| Authentication | JWT, Argon2id |
| Testing | Pytest |
| Database deployment | Docker Compose |
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 |
| Frontend routing | React Router 7 |
| Data fetching | TanStack Query 5 |
| Future AI | Embeddings, hybrid retrieval, reranking, LLM routing |
| Future vector storage | PostgreSQL + pgvector |

## 3. What We Have Completed

### 3.1 Backend foundation

Created a modular FastAPI backend with separate modules for:

- Authentication
- Users and roles
- Departments
- Catalogue
- Inventory
- Borrowings
- Reservations
- Search
- Audit logs

The initial architecture follows a modular monolith approach. This keeps development and deployment manageable before considering microservices.

### 3.2 PostgreSQL database

- Installed and configured Docker Desktop.
- Created a PostgreSQL 16 container.
- Configured persistent Docker volume storage.
- Connected the FastAPI application to PostgreSQL.
- Created and successfully applied the initial Alembic migration.
- Verified the application database tables and indexes.

The database separates:

- **Books:** canonical intellectual works.
- **Editions:** specific published editions.
- **Physical copies:** individual books owned by the library.

Availability is calculated from physical-copy records rather than maintained as an independent book-level counter.

### 3.3 Authentication and authorization

Implemented:

- Student registration.
- User login.
- JWT access tokens.
- Refresh-token rotation.
- Refresh-token hashing in the database.
- Logout and token revocation.
- Role-based access control.
- Password hashing using Argon2id.
- Server-side authorization checks.

Supported roles:

1. Admin
2. Librarian
3. Faculty
4. Student

### 3.4 Catalogue and inventory

Implemented APIs for:

- Creating and retrieving books.
- Managing authors, subjects, categories, and publishers.
- Creating and updating editions.
- Managing library locations.
- Registering physical copies.
- Updating copy status and condition.
- Checking real-time book availability.
- Previewing and committing catalogue imports.

### 3.5 Borrowing lifecycle

Successfully tested a complete borrowing lifecycle using PostgreSQL.

**Test scenario:**

1. Created a sample academic book: *Introduction to Algorithms*.
2. Added its third edition.
3. Registered a physical copy.
4. Created a student account.
5. Issued the book using the librarian/admin account.
6. Verified that availability changed from one available copy to zero.
7. Returned the book.
8. Verified that availability returned to one.

The database correctly reflected the physical copy's status throughout the process.

### 3.6 Initial API testing

The following areas have been tested:

- Health checks.
- Database connectivity.
- Authentication and RBAC.
- Catalogue operations.
- Inventory operations.
- Inventory concurrency tests.
- Search.
- Error handling.
- Database migrations.

**Latest automated test result:**

```text
11 passed
3 warnings
0 failed
```

The tests currently use isolated SQLite databases for automated testing. The application has also undergone manual PostgreSQL lifecycle testing.

### 3.7 Frontend foundation

A React frontend has already been created, including initial pages for:

- Student dashboard.
- Book search and book details.
- Assistant.
- Saved books.
- Faculty portal.
- Librarian portal.
- Admin portal.

The frontend currently uses mock data and has not yet been fully integrated with the real backend.

---

## 4. Problems Encountered During Development

This section records issues encountered while setting up and testing the system.

| Problem | What happened | Resolution / status |
|---|---|---|
| Python import errors | Initial Pytest execution could not resolve application imports. | Added `pythonpath = .` to `pytest.ini`. |
| Alembic executable | The virtual environment did not contain the expected `alembic.exe` executable. | Used `python -m alembic`. |
| PostgreSQL setup | Needed to configure Docker, database credentials, port mapping, and persistent storage. | PostgreSQL container started and became healthy. |
| Database migration | Needed to verify that the actual PostgreSQL schema matched the application's models. | Applied initial migration and checked tables and indexes. |
| Token expiration | Swagger requests failed with `TOKEN_EXPIRED`. | Re-authentication or refresh is required. |
| Swagger authentication | Registering a student did not automatically change the currently authorized Swagger user. | Understood that registration and Swagger authorization are separate. |
| Duplicate department | Department creation returned `409 DEPARTMENT_EXISTS`. | Existing department code/name must be reused or a different department created. |
| Catalogue response inconsistency | Book creation response initially returned empty author/subject arrays, while subsequent GET returned the persisted relationships. | Persistence verified; response serialization/loading needs improvement. |
| Test warnings | Starlette/httpx and deprecated HTTP status constant warnings appeared. | Non-blocking; cleanup remains pending. |

### Security issue encountered

Access and refresh tokens were accidentally shared during debugging through copied API responses and Swagger-generated requests.

These tokens should be treated as compromised. Associated refresh sessions should be revoked, and fresh authentication should be used. Tokens and credentials must never be committed to Git or shared in screenshots.

---

## 5. Current Limitations and Gaps

The backend foundation works, but the project is not yet a complete library discovery platform.

### Data limitations

- Only a small manually entered sample catalogue has been tested.
- No large, verified academic dataset has been imported.
- No university-provided catalogue has been integrated.
- External book metadata must not automatically create physical inventory.
- Imported metadata will need provenance and verification status.

### Frontend limitations

- Frontend still uses mock API services.
- Real authentication integration is pending.
- Student, faculty, librarian, and admin workflows need backend integration.
- Error handling, loading states, and API response mapping need verification.

### AI limitations

- No embeddings pipeline yet.
- No vector search yet.
- No LLM integration yet.
- No semantic retrieval or reranking.
- No recommendation engine.
- No conversational assistant connected to real catalogue data.

### Testing and production limitations

- Automated tests currently use SQLite fixtures.
- PostgreSQL-specific automated testing needs to be expanded.
- Concurrency and transaction behavior require further production-oriented testing.
- Security hardening, deployment configuration, monitoring, backup, and recovery are still pending.
- Catalogue response consistency needs improvement.

---

## 6. Data Integration: Next Major Milestone

The next priority is importing genuine academic book metadata.

### Selected initial data source

**Open Library**

- Website: https://openlibrary.org/
- Developer documentation: https://openlibrary.org/developers/api
- Dump documentation: https://openlibrary.org/developers/dumps
- Python client repository: https://github.com/internetarchive/openlibrary-client

The Python client is a supplementary API/client library, not the complete dataset itself.

### Planned data strategy

Use a hybrid ingestion approach:

1. Open Library bulk data dumps for large-scale metadata ingestion.
2. Open Library API/client for targeted metadata retrieval.
3. Custom Python ingestion pipeline for normalization, validation, and deduplication.
4. PostgreSQL for persistent catalogue storage.
5. University catalogue exports as the authoritative source for actual library holdings.

### Initial dataset target

Approximately 10,000 genuine academic book records across major academic areas.

| Academic area | Target records |
|---|---:|
| Computer Science and IT | 1,500 |
| AI and Machine Learning | 1,000 |
| Electronics and Electrical | 1,200 |
| Mechanical Engineering | 900 |
| Civil Engineering | 800 |
| Mathematics and Statistics | 900 |
| Physics and Chemistry | 1,000 |
| Business and Management | 1,000 |
| Humanities and Social Sciences | 900 |
| General Science and Other | 800 |
| **Total** | **10,000** |

These are targets, not guaranteed import counts. Final quantities depend on source quality and validation.

### Important data rules

- Do not fabricate book records.
- Preserve source identifiers and metadata provenance.
- Avoid duplicate books and editions.
- Validate ISBN-10 and ISBN-13 where available.
- Distinguish books, editions, and physical copies.
- Do not invent accession numbers, barcodes, locations, or availability.
- Mark externally imported metadata as unverified until librarian review.
- Check source licensing before production use.
- Avoid downloading multi-gigabyte dumps unnecessarily; use memory-efficient streaming and filtering.

---

## 7. Future Implementation Roadmap

Development will proceed in stages rather than implementing everything simultaneously.

### Phase 1 — Backend foundation

**[COMPLETED — initial implementation]**

- FastAPI backend.
- PostgreSQL integration.
- Database models and migrations.
- Authentication and RBAC.
- Catalogue and inventory APIs.
- Borrowing and reservation APIs.
- Basic search.
- Initial automated and manual testing.

### Phase 2 — Real academic dataset

**[NEXT PRIORITY]**

- Evaluate Open Library API and dumps.
- Finalize source and licensing strategy.
- Build a streaming ingestion pipeline.
- Normalize book, edition, author, and subject records.
- Deduplicate and validate records.
- Import approximately 10,000 academic records.
- Preserve metadata provenance.
- Add import reports and validation results.
- Ensure imported records do not create fake inventory.

### Phase 3 — Frontend/backend integration

- Replace mock API calls with real backend requests.
- Integrate login, registration, and role-based navigation.
- Connect catalogue search and book details.
- Integrate inventory and borrowing screens.
- Connect librarian catalogue management.
- Connect admin user and department management.
- Verify all major workflows end to end.

### Phase 4 — AI-powered book discovery

- Implement natural-language query understanding.
- Generate embeddings for searchable book metadata.
- Add semantic retrieval.
- Combine keyword and vector search.
- Implement result fusion.
- Add reranking.
- Apply availability and permission rules.
- Provide grounded explanations with book metadata references.

### Phase 5 — AI recommendations and assistant

- Personalized recommendations.
- Subject and department-based discovery.
- Conversational book finder.
- Context-aware search refinement.
- Similar-book recommendations.
- Explainable recommendation results.
- Reading-list and saved-book integration.

### Phase 6 — Security and production readiness

- Strengthen PostgreSQL-specific testing.
- Improve transaction and concurrency handling.
- Harden authentication and token handling.
- Implement audit monitoring.
- Add rate limiting and request validation.
- Configure backups and disaster recovery.
- Add structured logging and metrics.
- Configure production deployment.

### Phase 7 — Advanced capabilities

Potential future additions:

- ISBN and barcode-assisted catalogue entry.
- OCR-based extraction from book covers and documents.
- Multilingual search.
- Voice-based book discovery.
- Library usage analytics.
- Demand forecasting.
- Librarian-assisted metadata verification.
- Privacy-aware hybrid local/cloud AI model routing.

---

## 8. Planned AI Search Architecture

The intended search pipeline:

```text
Student Query
     |
     v
Intent Extraction
     |
     v
Query Understanding
     |
     +----------------------+
     |                      |
     v                      v
Keyword Search        Semantic Search
     |                      |
     +----------+-----------+
                |
                v
          Result Fusion
                |
                v
             Reranking
                |
                v
       Library Business Rules
                |
                v
      Actual Database Lookup
                |
                v
       Grounded Search Results
                |
                v
       Explanation to Student
```

### Recommendation scoring concept

An experimental recommendation score is planned:

$$
S = 0.40R + 0.25L + 0.20P + 0.15A
$$

Where:

- $R$: relevance to the search or user interest.
- $L$: learning and academic relevance.
- $P$: popularity or demand.
- $A$: availability-related preference.

The weights will be evaluated and adjusted using librarian-labelled data. Availability must be a hard filter when a user explicitly asks for books that can currently be borrowed.

---

## 9. Development Principles

The following principles will guide implementation:

1. **Real data over fabricated data:** Use genuine academic metadata and preserve its source.
2. **Correct inventory:** Availability must come from actual physical copies.
3. **Modular architecture:** Keep backend modules independent and maintainable.
4. **Security first:** Protect user data, credentials, borrowing history, and administrative operations.
5. **Grounded AI:** AI must answer using actual catalogue information and must not invent books.
6. **Privacy-aware AI:** Do not send the entire library database, personal information, or borrowing history to external models.
7. **Incremental development:** Complete and verify each milestone before moving to the next.
8. **Test before integration:** Validate API behavior and database consistency before frontend or AI integration.
9. **Traceability:** Maintain audit records and metadata provenance.
10. **Scalable foundations:** Build for university-scale use without introducing unnecessary infrastructure complexity too early.

---

## 10. Current Project Status

| Component | Status |
|---|---|
| Backend architecture | Initial implementation completed |
| PostgreSQL | Configured and verified |
| Database migrations | Initial migration applied |
| Authentication | Implemented and tested |
| Role-based access | Implemented |
| Catalogue APIs | Implemented |
| Inventory APIs | Implemented |
| Borrowing lifecycle | Manually verified |
| Reservations | Initial implementation completed |
| Basic search | Implemented |
| Automated tests | 11 passing |
| Frontend | Initial UI completed, mock data |
| Real academic dataset | Pending |
| Frontend/backend integration | Pending |
| Embeddings and vector search | Pending |
| AI assistant | Pending |
| AI recommendations | Pending |
| Production deployment | Pending |

## 11. Immediate Next Steps

1. Review the Open Library client and official data documentation.
2. Finalize the dataset acquisition and licensing strategy.
3. Design the ingestion pipeline around the existing PostgreSQL schema.
4. Import and validate real academic metadata.
5. Verify dataset quality and database consistency.
6. Begin frontend/backend integration.
7. Start AI development only after the real catalogue is ready.

---

## 12. Project Philosophy

Smart Library Book Finder AI is not intended to be just another library CRUD application.

The objective is to build a reliable academic discovery platform where real catalogue data, correct physical inventory, secure library operations, and intelligent search work together.

**Build the foundation correctly. Integrate real data. Then make it intelligent.**

---

## Local Setup Guides

- **Backend setup & API docs:** [backend/README.md](backend/README.md)
- **Frontend-to-backend integration contract:** [backend/FRONTEND_INTEGRATION.md](backend/FRONTEND_INTEGRATION.md)
- **Frontend local development:** run `pnpm install` and `pnpm dev` inside `frontend/`

---

*Documentation reflects the implementation and testing completed as of December 2026. Features listed under future phases are planned and should not be considered implemented.*
