from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Reservation(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "reservations"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'ready', 'fulfilled', 'cancelled', 'expired')",
            name="ck_reservations_status",
        ),
    )

    book_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("books.id", ondelete="CASCADE"), nullable=False, index=True
    )
    edition_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("book_editions.id", ondelete="SET NULL"), nullable=True
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    pickup_location_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("library_locations.id", ondelete="SET NULL"), nullable=True
    )
    assigned_copy_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("physical_copies.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)

    book = relationship("Book")
    edition = relationship("BookEdition")
    user = relationship("User")
    pickup_location = relationship("LibraryLocation")
    assigned_copy = relationship("PhysicalCopy")
