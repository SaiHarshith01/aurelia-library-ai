"""Initial normalized schema for Smart Library Book Finder AI.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-22
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # 1. Roles
    op.create_table(
        "roles",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(32), nullable=False, unique=True),
        sa.Column("description", sa.String(255), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_roles_name", "roles", ["name"], unique=True)

    # 2. Departments
    op.create_table(
        "departments",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("code", sa.String(24), nullable=False, unique=True),
        sa.Column("name", sa.String(120), nullable=False, unique=True),
        sa.Column("faculty_name", sa.String(160), nullable=False, server_default=""),
        sa.Column("liaison_name", sa.String(120), nullable=False, server_default=""),
        sa.Column("building", sa.String(120), nullable=False, server_default=""),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("status IN ('active', 'review', 'inactive')", name="ck_departments_status"),
    )
    op.create_index("ix_departments_code", "departments", ["code"], unique=True)
    op.create_index("ix_departments_name", "departments", ["name"], unique=True)

    # 3. Users
    op.create_table(
        "users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("academic_id", sa.String(48), nullable=False, unique=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("full_name", sa.String(160), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("role_id", sa.String(36), sa.ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("department_id", sa.String(36), sa.ForeignKey("departments.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("status IN ('active', 'invited', 'suspended')", name="ck_users_status"),
    )
    op.create_index("ix_users_academic_id", "users", ["academic_id"], unique=True)
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_role_id", "users", ["role_id"])
    op.create_index("ix_users_department_id", "users", ["department_id"])

    # 4. Refresh Tokens
    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("jti", sa.String(36), nullable=False, unique=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_refresh_tokens_jti", "refresh_tokens", ["jti"], unique=True)
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])

    # 5. Catalogue Authorities (Publishers, Authors, Categories, Subjects)
    op.create_table(
        "publishers",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(180), nullable=False, unique=True),
        sa.Column("website", sa.String(255), nullable=True),
        sa.Column("country", sa.String(80), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_publishers_name", "publishers", ["name"], unique=True)

    op.create_table(
        "authors",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("full_name", sa.String(180), nullable=False),
        sa.Column("sort_name", sa.String(180), nullable=True),
        sa.Column("orcid", sa.String(40), nullable=True, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_authors_full_name", "authors", ["full_name"])

    op.create_table(
        "categories",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(80), nullable=False, unique=True),
        sa.Column("description", sa.String(255), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_categories_name", "categories", ["name"], unique=True)

    op.create_table(
        "subjects",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False, unique=True),
        sa.Column("scheme", sa.String(40), nullable=False, server_default="LOCAL"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_subjects_name", "subjects", ["name"], unique=True)

    # 6. Books (abstract work)
    op.create_table(
        "books",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("title", sa.String(320), nullable=False),
        sa.Column("subtitle", sa.String(320), nullable=True),
        sa.Column("call_number", sa.String(64), nullable=False, server_default=""),
        sa.Column("language", sa.String(48), nullable=False, server_default="English"),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("academic_level", sa.String(32), nullable=False, server_default="Intermediate"),
        sa.Column("department_id", sa.String(36), sa.ForeignKey("departments.id", ondelete="SET NULL"), nullable=True),
        sa.Column("category_id", sa.String(36), sa.ForeignKey("categories.id", ondelete="SET NULL"), nullable=True),
        sa.Column("approval_status", sa.String(24), nullable=False, server_default="pending_review"),
        sa.Column("processing_stage", sa.String(24), nullable=False, server_default="cataloging"),
        sa.Column("is_ebook_available", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_by_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "approval_status IN ('approved', 'pending_review', 'needs_metadata', 'archived')",
            name="ck_books_approval_status",
        ),
        sa.CheckConstraint(
            "processing_stage IN ('ordered', 'received', 'cataloging', 'shelved', 'published')",
            name="ck_books_processing_stage",
        ),
        sa.CheckConstraint(
            "academic_level IN ('Introductory', 'Intermediate', 'Advanced', 'Graduate')",
            name="ck_books_academic_level",
        ),
    )
    op.create_index("ix_books_title", "books", ["title"])
    op.create_index("ix_books_title_lower", "books", ["title"])
    op.create_index("ix_books_call_number", "books", ["call_number"])
    op.create_index("ix_books_department_id", "books", ["department_id"])
    op.create_index("ix_books_category_id", "books", ["category_id"])
    op.create_index("ix_books_approval_status", "books", ["approval_status"])
    op.create_index("ix_books_processing_stage", "books", ["processing_stage"])

    op.create_table(
        "book_authors",
        sa.Column("book_id", sa.String(36), sa.ForeignKey("books.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("author_id", sa.String(36), sa.ForeignKey("authors.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("author_order", sa.Integer(), nullable=False, server_default="1"),
    )

    op.create_table(
        "book_subjects",
        sa.Column("book_id", sa.String(36), sa.ForeignKey("books.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("subject_id", sa.String(36), sa.ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True),
    )

    # 7. Book Editions (distinct manifestation with ISBN, publisher, year)
    op.create_table(
        "book_editions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("book_id", sa.String(36), sa.ForeignKey("books.id", ondelete="CASCADE"), nullable=False),
        sa.Column("publisher_id", sa.String(36), sa.ForeignKey("publishers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("edition_label", sa.String(80), nullable=False, server_default="1st Edition"),
        sa.Column("isbn13", sa.String(13), nullable=True, unique=True),
        sa.Column("isbn10", sa.String(10), nullable=True, unique=True),
        sa.Column("publication_year", sa.Integer(), nullable=False),
        sa.Column("pages", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("format", sa.String(32), nullable=False, server_default="Print"),
        sa.Column("imprint_label", sa.String(120), nullable=False, server_default=""),
        sa.Column("cover_palette", sa.String(24), nullable=False, server_default="teal"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("publication_year >= 1450 AND publication_year <= 2100", name="ck_editions_publication_year"),
        sa.CheckConstraint("pages >= 0", name="ck_editions_pages_non_negative"),
        sa.UniqueConstraint("book_id", "edition_label", "publication_year", name="uq_book_edition_year"),
    )
    op.create_index("ix_book_editions_book_id", "book_editions", ["book_id"])
    op.create_index("ix_book_editions_publisher_id", "book_editions", ["publisher_id"])
    op.create_index("ix_book_editions_isbn13", "book_editions", ["isbn13"], unique=True)
    op.create_index("ix_book_editions_isbn10", "book_editions", ["isbn10"], unique=True)
    op.create_index("ix_book_editions_publication_year", "book_editions", ["publication_year"])

    # 8. Library Locations & Physical Copies
    op.create_table(
        "library_locations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("campus_branch", sa.String(120), nullable=False),
        sa.Column("floor", sa.String(40), nullable=False),
        sa.Column("section", sa.String(120), nullable=False),
        sa.Column("shelf_code", sa.String(48), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("campus_branch", "floor", "section", "shelf_code", name="uq_library_location_slot"),
    )
    op.create_index("ix_library_locations_campus_branch", "library_locations", ["campus_branch"])
    op.create_index("ix_library_locations_shelf_code", "library_locations", ["shelf_code"])

    op.create_table(
        "physical_copies",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("edition_id", sa.String(36), sa.ForeignKey("book_editions.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("location_id", sa.String(36), sa.ForeignKey("library_locations.id", ondelete="SET NULL"), nullable=True),
        sa.Column("accession_number", sa.String(64), nullable=False, unique=True),
        sa.Column("barcode", sa.String(64), nullable=True, unique=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="available"),
        sa.Column("condition", sa.String(16), nullable=False, server_default="Fine"),
        sa.Column("last_scanned_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('available', 'checked_out', 'reserved', 'in_repair', 'lost')",
            name="ck_physical_copies_status",
        ),
        sa.CheckConstraint(
            "condition IN ('Fine', 'Good', 'Fair', 'Damaged')",
            name="ck_physical_copies_condition",
        ),
    )
    op.create_index("ix_physical_copies_edition_id", "physical_copies", ["edition_id"])
    op.create_index("ix_physical_copies_location_id", "physical_copies", ["location_id"])
    op.create_index("ix_physical_copies_accession_number", "physical_copies", ["accession_number"], unique=True)
    op.create_index("ix_physical_copies_barcode", "physical_copies", ["barcode"], unique=True)
    op.create_index("ix_physical_copies_status", "physical_copies", ["status"])

    # 9. Borrowings
    op.create_table(
        "borrowings",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("copy_id", sa.String(36), sa.ForeignKey("physical_copies.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("borrower_id", sa.String(36), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("issued_by_id", sa.String(36), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("returned_to_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("returned_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("renewal_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("status IN ('active', 'returned', 'overdue')", name="ck_borrowings_status"),
        sa.CheckConstraint("renewal_count >= 0", name="ck_borrowings_renewal_non_negative"),
    )
    op.create_index("ix_borrowings_copy_id", "borrowings", ["copy_id"])
    op.create_index("ix_borrowings_borrower_id", "borrowings", ["borrower_id"])
    op.create_index("ix_borrowings_due_at", "borrowings", ["due_at"])
    op.create_index("ix_borrowings_status", "borrowings", ["status"])

    # 10. Reservations
    op.create_table(
        "reservations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("book_id", sa.String(36), sa.ForeignKey("books.id", ondelete="CASCADE"), nullable=False),
        sa.Column("edition_id", sa.String(36), sa.ForeignKey("book_editions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("pickup_location_id", sa.String(36), sa.ForeignKey("library_locations.id", ondelete="SET NULL"), nullable=True),
        sa.Column("assigned_copy_id", sa.String(36), sa.ForeignKey("physical_copies.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('pending', 'ready', 'fulfilled', 'cancelled', 'expired')",
            name="ck_reservations_status",
        ),
    )
    op.create_index("ix_reservations_book_id", "reservations", ["book_id"])
    op.create_index("ix_reservations_user_id", "reservations", ["user_id"])
    op.create_index("ix_reservations_status", "reservations", ["status"])

    # 11. Audit Logs
    op.create_table(
        "audit_logs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("actor_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("actor_email", sa.String(255), nullable=False, server_default="system"),
        sa.Column("actor_role", sa.String(32), nullable=False, server_default="system"),
        sa.Column("action", sa.String(120), nullable=False),
        sa.Column("category", sa.String(40), nullable=False),
        sa.Column("target_type", sa.String(64), nullable=False, server_default=""),
        sa.Column("target_id", sa.String(64), nullable=True),
        sa.Column("detail", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_audit_logs_actor_id", "audit_logs", ["actor_id"])
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"])
    op.create_index("ix_audit_logs_category", "audit_logs", ["category"])
    op.create_index("ix_audit_logs_target_id", "audit_logs", ["target_id"])
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"])

    # PostgreSQL-specific full-text search GIN index (traditional lexical search — no pgvector/embeddings)
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(
            """
            CREATE INDEX ix_books_fts_gin ON books
            USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(subtitle, '') || ' ' || coalesce(description, '')));
            """
        )
        op.execute(
            """
            CREATE INDEX ix_authors_fts_gin ON authors
            USING GIN (to_tsvector('english', coalesce(full_name, '')));
            """
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_authors_fts_gin;")
        op.execute("DROP INDEX IF EXISTS ix_books_fts_gin;")

    for table in (
        "audit_logs",
        "reservations",
        "borrowings",
        "physical_copies",
        "library_locations",
        "book_editions",
        "book_subjects",
        "book_authors",
        "books",
        "subjects",
        "categories",
        "authors",
        "publishers",
        "refresh_tokens",
        "users",
        "departments",
        "roles",
    ):
        op.drop_table(table)
