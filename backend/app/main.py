from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import get_settings
from app.core.database import get_engine
from app.core.exceptions import register_exception_handlers
from app.modules.audit.router import router as audit_router
from app.modules.auth.router import router as auth_router
from app.modules.borrowings.router import router as borrowings_router
from app.modules.catalogue.router import router as catalogue_router
from app.modules.departments.router import router as departments_router
from app.modules.inventory.router import router as inventory_router
from app.modules.reservations.router import router as reservations_router
from app.modules.search.router import router as search_router
from app.modules.users.router import router as users_router


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "Versioned modular-monolith REST API for Smart Library Book Finder AI. "
            "Covers authentication (JWT + Argon2id), RBAC, departments, normalized "
            "catalogue (books, editions, authors, subjects, categories, publishers), "
            "physical copy inventory, concurrency-safe borrowings, reservations, "
            "traditional PostgreSQL lexical search, and audit logging. "
            "AI/embedding/semantic features are intentionally excluded from this milestone."
        ),
        openapi_url=f"{settings.api_v1_prefix}/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    @app.get("/health", tags=["Health"])
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "smart-library-api", "version": "0.1.0"}

    @app.get("/health/db", tags=["Health"])
    def health_db() -> dict[str, str]:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
            dialect = conn.dialect.name
        return {"status": "ok", "database": dialect}

    prefix = settings.api_v1_prefix
    app.include_router(auth_router, prefix=prefix)
    app.include_router(users_router, prefix=prefix)
    app.include_router(departments_router, prefix=prefix)
    app.include_router(catalogue_router, prefix=prefix)
    app.include_router(inventory_router, prefix=prefix)
    app.include_router(borrowings_router, prefix=prefix)
    app.include_router(reservations_router, prefix=prefix)
    app.include_router(search_router, prefix=prefix)
    app.include_router(audit_router, prefix=prefix)

    return app


app = create_app()
