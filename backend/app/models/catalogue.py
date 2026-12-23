from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Publisher(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "publishers"

    name: Mapped[str] = mapped_column(String(180), unique=True, nullable=False, index=True)
    website: Mapped[str | None] = mapped_column(String(255), nullable=True)
    country: Mapped[str | None] = mapped_column(String(80), nullable=True)

    editions: Mapped[list["BookEdition"]] = relationship("BookEdition", back_populates="publisher")


class Author(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "authors"

    full_name: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    sort_name: Mapped[str | None] = mapped_column(String(180), nullable=True)
    orcid: Mapped[str | None] = mapped_column(String(40), unique=True, nullable=True)

    book_links: Mapped[list["BookAuthor"]] = relationship(
        "BookAuthor", back_populates="author", cascade="all, delete-orphan"
    )


class Category(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "categories"

    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(String(255), default="", nullable=False)

    books: Mapped[list["Book"]] = relationship("Book", back_populates="category")


class Subject(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "subjects"

    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    scheme: Mapped[str] = mapped_column(String(40), default="LOCAL", nullable=False)

    book_links: Mapped[list["BookSubject"]] = relationship(
        "BookSubject", back_populates="subject", cascade="all, delete-orphan"
    )


class BookAuthor(Base):
    __tablename__ = "book_authors"

    book_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("books.id", ondelete="CASCADE"), primary_key=True
    )
    author_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("authors.id", ondelete="CASCADE"), primary_key=True
    )
    author_order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    book: Mapped["Book"] = relationship("Book", back_populates="author_links")
    author: Mapped["Author"] = relationship("Author", back_populates="book_links")


class BookSubject(Base):
    __tablename__ = "book_subjects"

    book_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("books.id", ondelete="CASCADE"), primary_key=True
    )
    subject_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True
    )

    book: Mapped["Book"] = relationship("Book", back_populates="subject_links")
    subject: Mapped["Subject"] = relationship("Subject", back_populates="book_links")


class Book(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Abstract bibliographic work. Physical availability is ALWAYS derived from physical_copies."""

    __tablename__ = "books"
    __table_args__ = (
        CheckConstraint(
            "approval_status IN ('approved', 'pending_review', 'needs_metadata', 'archived')",
            name="ck_books_approval_status",
        ),
        CheckConstraint(
            "processing_stage IN ('ordered', 'received', 'cataloging', 'shelved', 'published')",
            name="ck_books_processing_stage",
        ),
        CheckConstraint(
            "academic_level IN ('Introductory', 'Intermediate', 'Advanced', 'Graduate')",
            name="ck_books_academic_level",
        ),
        Index("ix_books_title_lower", "title"),
    )

    title: Mapped[str] = mapped_column(String(320), nullable=False, index=True)
    subtitle: Mapped[str | None] = mapped_column(String(320), nullable=True)
    call_number: Mapped[str] = mapped_column(String(64), default="", nullable=False, index=True)
    language: Mapped[str] = mapped_column(String(48), default="English", nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    academic_level: Mapped[str] = mapped_column(String(32), default="Intermediate", nullable=False)
    department_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    category_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    approval_status: Mapped[str] = mapped_column(
        String(24), default="pending_review", nullable=False, index=True
    )
    processing_stage: Mapped[str] = mapped_column(
        String(24), default="cataloging", nullable=False, index=True
    )
    is_ebook_available: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    department = relationship("Department", back_populates="books")
    category = relationship("Category", back_populates="books")
    author_links: Mapped[list["BookAuthor"]] = relationship(
        "BookAuthor",
        back_populates="book",
        cascade="all, delete-orphan",
        order_by="BookAuthor.author_order",
    )
    subject_links: Mapped[list["BookSubject"]] = relationship(
        "BookSubject", back_populates="book", cascade="all, delete-orphan"
    )
    editions: Mapped[list["BookEdition"]] = relationship(
        "BookEdition", back_populates="book", cascade="all, delete-orphan"
    )


class BookEdition(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Specific published manifestation (ISBN, publisher, year, page count) of a Book work."""

    __tablename__ = "book_editions"
    __table_args__ = (
        CheckConstraint(
            "publication_year >= 1450 AND publication_year <= 2100",
            name="ck_editions_publication_year",
        ),
        CheckConstraint("pages >= 0", name="ck_editions_pages_non_negative"),
        UniqueConstraint("book_id", "edition_label", "publication_year", name="uq_book_edition_year"),
    )

    book_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("books.id", ondelete="CASCADE"), nullable=False, index=True
    )
    publisher_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("publishers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    edition_label: Mapped[str] = mapped_column(String(80), default="1st Edition", nullable=False)
    isbn13: Mapped[str | None] = mapped_column(String(13), unique=True, nullable=True, index=True)
    isbn10: Mapped[str | None] = mapped_column(String(10), unique=True, nullable=True, index=True)
    publication_year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    pages: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    format: Mapped[str] = mapped_column(String(32), default="Print", nullable=False)
    imprint_label: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    cover_palette: Mapped[str] = mapped_column(String(24), default="teal", nullable=False)

    book: Mapped["Book"] = relationship("Book", back_populates="editions")
    publisher: Mapped["Publisher | None"] = relationship("Publisher", back_populates="editions")
    copies: Mapped[list["PhysicalCopy"]] = relationship(  # type: ignore[name-defined]
        "PhysicalCopy", back_populates="edition"
    )
