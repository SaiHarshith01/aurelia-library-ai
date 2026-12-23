from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Department(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "departments"
    __table_args__ = (
        CheckConstraint("status IN ('active', 'review', 'inactive')", name="ck_departments_status"),
    )

    code: Mapped[str] = mapped_column(String(24), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    faculty_name: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    liaison_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    building: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False)

    users: Mapped[list["User"]] = relationship("User", back_populates="department")  # type: ignore[name-defined]
    books: Mapped[list["Book"]] = relationship("Book", back_populates="department")  # type: ignore[name-defined]
