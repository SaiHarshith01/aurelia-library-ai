# Smart Library Book Finder AI — Backend Foundation

Modular-monolith FastAPI backend implementing the non-AI production foundation: normalized PostgreSQL schema, Alembic migrations, JWT + Argon2id authentication, role-based access control (`student`, `faculty`, `librarian`, `admin`), catalogue management, bulk CSV intake, physical copy inventory, concurrency-safe borrowings, reservations, traditional lexical search, and audit logging.

> **Scope note:** LLM integration, embeddings, `pgvector`, semantic search, and conversational AI are intentionally excluded from this milestone.

## Architecture

```
backend/
├── alembic/
│   ├── env.py
│   └── versions/0001_initial_schema.py
├── app/
│   ├── core/          # config, database, security (Argon2id + JWT), exceptions, ISBN validators
│   ├── models/        # Normalized SQLAlchemy 2.x ORM models
│   ├── modules/
│   │   ├── auth/          # Register, login, refresh rotation, logout, /me
│   │   ├── users/         # Admin user provisioning, roles
│   │   ├── departments/   # Academic departments CRUD
│   │   ├── catalogue/     # Books, editions, authors, subjects, categories, publishers, CSV import
│   │   ├── inventory/     # Locations, physical copies (unique accession_number), derived availability
│   │   ├── borrowings/    # Transactional SELECT ... FOR UPDATE issue/return
│   │   ├── reservations/  # Hold placement, ready assignment, cancellation
│   │   ├── search/        # PostgreSQL tsvector/GIN + lexical fallback
│   │   └── audit/         # Queryable audit log
│   ├── main.py        # FastAPI application entrypoint
│   └── seed.py        # Idempotent RBAC role & optional env-driven bootstrap admin seed
├── tests/             # Pytest suite (DB, migrations, auth, RBAC, CRUD, concurrency, search, errors)
├── docker-compose.yml # Local PostgreSQL 16 service
├── requirements.txt
├── .env.example
└── FRONTEND_INTEGRATION.md
```

## Quick Start (Local Development)

1. **Create `.env` from example** and set a random `JWT_SECRET_KEY`:

   ```powershell
   cd D:\Library-AI\backend
   copy .env.example .env
   .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
   ```

2. **Start PostgreSQL via Docker Compose** (ensure Docker Desktop is running):

   ```powershell
   docker compose up -d postgres
   ```

3. **Run database migrations**:

   ```powershell
   .\.venv\Scripts\alembic.exe upgrade head
   ```

4. **Seed required RBAC roles** (and optional bootstrap admin if set in `.env`):

   ```powershell
   .\.venv\Scripts\python.exe -m app.seed
   ```

5. **Start FastAPI server**:

   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
   ```

   - Swagger UI: `http://localhost:8000/docs`
   - ReDoc: `http://localhost:8000/redoc`
   - Health check: `http://localhost:8000/health` & `http://localhost:8000/health/db`

## Running Tests

```powershell
cd D:\Library-AI\backend
.\.venv\Scripts\pytest.exe
```

By default, tests run against isolated temporary SQLite databases so they execute cleanly without requiring a live PostgreSQL instance. To test migrations and row-level locking against PostgreSQL directly, set `TEST_DATABASE_URL` to a dedicated PostgreSQL test database.
