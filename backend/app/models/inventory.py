from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class LibraryLocation(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "library_locations"
    __table_args__ = (
        UniqueConstraint(
            "campus_branch", "floor", "section", "shelf_code", name="uq_library_location_slot"
        ),
    )

    campus_branch: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    floor: Mapped[str] = mapped_column(String(40), nullable=False)
    section: Mapped[str] = mapped_column(String(120), nullable=False)
    shelf_code: Mapped[str] = mapped_column(String(48), nullable=False, index=True)

    copies: Mapped[list["PhysicalCopy"]] = relationship("PhysicalCopy", back_populates="location")


class PhysicalCopy(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Individual physical item on a shelf. Holds unique accession_number and real circulation status."""

    __tablename__ = "physical_copies"
    __table_args__ = (
        CheckConstraint(
            "status IN ('available', 'checked_out', 'reserved', 'in_repair', 'lost')",
            name="ck_physical_copies_status",
        ),
        CheckConstraint(
            "condition IN ('Fine', 'Good', 'Fair', 'Damaged')",
            name="ck_physical_copies_condition",
        ),
    )

    edition_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("book_editions.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    location_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("library_locations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    accession_number: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False, index=True
    )
    barcode: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True, index=True)
    status: Mapped[str] = mapped_column(
        String(20), default="available", nullable=False, index=True
    )
    condition: Mapped[str] = mapped_column(String(16), default="Fine", nullable=False)
    last_scanned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    edition = relationship("BookEdition", back_populates="copies")
    location: Mapped["LibraryLocation | None"] = relationship(
        "LibraryLocation", back_populates="copies"
    )
    borrowings = relationship("Borrowing", back_populates="copy")  # type: ignore[name-defined]
