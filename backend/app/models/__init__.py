"""Import all ORM models here so SQLAlchemy Base.metadata and Alembic discover them."""

from app.models.audit import AuditLog
from app.models.auth import RefreshToken, Role
from app.models.borrowings import Borrowing
from app.models.catalogue import (
    Author,
    Book,
    BookAuthor,
    BookEdition,
    BookSubject,
    Category,
    Publisher,
    Subject,
)
from app.models.departments import Department
from app.models.inventory import LibraryLocation, PhysicalCopy
from app.models.reservations import Reservation
from app.models.users import User

__all__ = [
    "AuditLog",
    "Author",
    "Book",
    "BookAuthor",
    "BookEdition",
    "BookSubject",
    "Borrowing",
    "Category",
    "Department",
    "LibraryLocation",
    "PhysicalCopy",
    "Publisher",
    "RefreshToken",
    "Reservation",
    "Role",
    "Subject",
    "User",
]
