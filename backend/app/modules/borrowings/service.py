from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.borrowings import Borrowing
from app.models.catalogue import BookEdition
from app.models.inventory import PhysicalCopy
from app.models.users import User
from app.modules.audit.service import write_audit_log
from app.modules.borrowings.schemas import BorrowingOut, IssueCopyRequest


def _load_borrowing(db: Session, borrowing_id: str) -> Borrowing:
    row = db.scalar(
        select(Borrowing)
        .options(
            joinedload(Borrowing.borrower),
            joinedload(Borrowing.copy).joinedload(PhysicalCopy.edition).joinedload(BookEdition.book),
        )
        .where(Borrowing.id == borrowing_id)
    )
    if row is None:
        raise NotFoundError("Borrowing record not found.", code="BORROWING_NOT_FOUND")
    return row


def to_borrowing_out(b: Borrowing) -> BorrowingOut:
    edition = b.copy.edition if b.copy else None
    book = edition.book if edition else None
    return BorrowingOut(
        id=b.id,
        copy_id=b.copy_id,
        accession_number=b.copy.accession_number if b.copy else "",
        book_id=book.id if book else "",
        book_title=book.title if book else "",
        borrower_id=b.borrower_id,
        borrower_email=b.borrower.email if b.borrower else "",
        issued_by_id=b.issued_by_id,
        returned_to_id=b.returned_to_id,
        issued_at=b.issued_at,
        due_at=b.due_at,
        returned_at=b.returned_at,
        renewal_count=b.renewal_count,
        status=b.status,
        notes=b.notes,
    )


def issue_copy(db: Session, payload: IssueCopyRequest, actor: User) -> Borrowing:
    """
    Concurrency-safe physical copy issuance.
    Uses SELECT ... FOR UPDATE on PostgreSQL and an atomic conditional UPDATE
    (`WHERE id = :id AND status = 'available'`) so two concurrent requests can
    never double-issue the same physical copy on any database backend.
    """
    borrower = db.scalar(
        select(User).options(joinedload(User.role)).where(User.id == payload.borrower_id)
    )
    if borrower is None:
        raise NotFoundError("Borrower account not found.", code="USER_NOT_FOUND")
    if borrower.status != "active":
        raise ForbiddenError(f"Borrower account is {borrower.status}.", code="BORROWER_INACTIVE")

    # Lock row on PostgreSQL to serialize concurrent attempts explicitly
    is_postgres = db.bind is not None and db.bind.dialect.name == "postgresql"
    copy_stmt = select(PhysicalCopy).where(PhysicalCopy.id == payload.copy_id)
    if is_postgres:
        copy_stmt = copy_stmt.with_for_update()

    copy = db.scalar(copy_stmt)
    if copy is None:
        raise NotFoundError("Physical copy not found.", code="COPY_NOT_FOUND")

    now = datetime.now(timezone.utc)
    # Atomic state transition guard (works on both PostgreSQL & SQLite)
    result = db.execute(
        update(PhysicalCopy)
        .where(PhysicalCopy.id == payload.copy_id, PhysicalCopy.status == "available")
        .values(status="checked_out", last_scanned_at=now, updated_at=now)
    )
    if result.rowcount != 1:
        db.rollback()
        raise ConflictError(
            f"Physical copy '{copy.accession_number}' is not available (current status: {copy.status}).",
            code="COPY_NOT_AVAILABLE",
        )

    settings = get_settings()
    default_days = (
        settings.default_faculty_loan_days
        if (borrower.role and borrower.role.name == "faculty")
        else settings.default_student_loan_days
    )
    days = payload.loan_days or default_days

    borrowing = Borrowing(
        copy_id=copy.id,
        borrower_id=borrower.id,
        issued_by_id=actor.id,
        issued_at=now,
        due_at=now + timedelta(days=days),
        status="active",
        notes=payload.notes.strip(),
    )
    db.add(borrowing)
    db.flush()

    write_audit_log(
        db,
        action="Issued copy",
        category="inventory",
        target_type="borrowing",
        target_id=borrowing.id,
        detail=f"Copy {copy.accession_number} issued to {borrower.email} (due in {days}d)",
        actor=actor,
    )
    db.commit()
    return _load_borrowing(db, borrowing.id)


def return_copy(db: Session, borrowing_id: str, actor: User, notes: str = "") -> Borrowing:
    is_postgres = db.bind is not None and db.bind.dialect.name == "postgresql"
    stmt = select(Borrowing).where(Borrowing.id == borrowing_id)
    if is_postgres:
        stmt = stmt.with_for_update()

    borrowing = db.scalar(stmt)
    if borrowing is None:
        raise NotFoundError("Borrowing record not found.", code="BORROWING_NOT_FOUND")
    if borrowing.status == "returned":
        raise ConflictError("This borrowing has already been returned.", code="ALREADY_RETURNED")

    now = datetime.now(timezone.utc)
    borrowing.status = "returned"
    borrowing.returned_at = now
    borrowing.returned_to_id = actor.id
    if notes:
        borrowing.notes = f"{borrowing.notes}\nReturn: {notes.strip()}".strip()

    copy_stmt = select(PhysicalCopy).where(PhysicalCopy.id == borrowing.copy_id)
    if is_postgres:
        copy_stmt = copy_stmt.with_for_update()
    copy = db.scalar(copy_stmt)
    if copy is not None:
        copy.status = "available"
        copy.last_scanned_at = now

    write_audit_log(
        db,
        action="Returned copy",
        category="inventory",
        target_type="borrowing",
        target_id=borrowing.id,
        detail=f"Copy {copy.accession_number if copy else borrowing.copy_id} returned",
        actor=actor,
    )
    db.commit()
    return _load_borrowing(db, borrowing.id)


def list_borrowings(
    db: Session, *, borrower_id: str | None = None, status_filter: str | None = None
) -> list[Borrowing]:
    stmt = select(Borrowing).options(
        joinedload(Borrowing.borrower),
        joinedload(Borrowing.copy).joinedload(PhysicalCopy.edition).joinedload(BookEdition.book),
    )
    if borrower_id:
        stmt = stmt.where(Borrowing.borrower_id == borrower_id)
    if status_filter:
        stmt = stmt.where(Borrowing.status == status_filter)
    return list(db.scalars(stmt.order_by(Borrowing.issued_at.desc())))
