from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin, utcnow


class Borrowing(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "borrowings"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'returned', 'overdue')", name="ck_borrowings_status"
        ),
        CheckConstraint("renewal_count >= 0", name="ck_borrowings_renewal_non_negative"),
    )

    copy_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("physical_copies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    borrower_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    issued_by_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    returned_to_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    issued_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    returned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    renewal_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False, index=True)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)

    copy = relationship("PhysicalCopy", back_populates="borrowings")
    borrower = relationship("User", foreign_keys=[borrower_id])
    issued_by = relationship("User", foreign_keys=[issued_by_id])
    returned_to = relationship("User", foreign_keys=[returned_to_id])
