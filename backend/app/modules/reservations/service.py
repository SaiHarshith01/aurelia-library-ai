from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.catalogue import Book
from app.models.inventory import LibraryLocation, PhysicalCopy
from app.models.reservations import Reservation
from app.models.users import User
from app.modules.audit.service import write_audit_log
from app.modules.reservations.schemas import (
    ReservationCreate,
    ReservationOut,
    ReservationStatusUpdate,
)


def _load(db: Session, reservation_id: str) -> Reservation:
    row = db.scalar(
        select(Reservation)
        .options(
            joinedload(Reservation.book),
            joinedload(Reservation.user),
            joinedload(Reservation.pickup_location),
        )
        .where(Reservation.id == reservation_id)
    )
    if row is None:
        raise NotFoundError("Reservation not found.", code="RESERVATION_NOT_FOUND")
    return row


def to_reservation_out(r: Reservation) -> ReservationOut:
    return ReservationOut(
        id=r.id,
        book_id=r.book_id,
        book_title=r.book.title if r.book else "",
        edition_id=r.edition_id,
        user_id=r.user_id,
        user_email=r.user.email if r.user else "",
        pickup_location_id=r.pickup_location_id,
        pickup_branch=r.pickup_location.campus_branch if r.pickup_location else None,
        assigned_copy_id=r.assigned_copy_id,
        status=r.status,
        expires_at=r.expires_at,
        notes=r.notes,
        created_at=r.created_at,
    )


def create_reservation(db: Session, payload: ReservationCreate, user: User) -> Reservation:
    book = db.get(Book, payload.book_id)
    if book is None:
        raise NotFoundError("Book not found.", code="BOOK_NOT_FOUND")
    if payload.pickup_location_id and db.get(LibraryLocation, payload.pickup_location_id) is None:
        raise NotFoundError("Pickup location not found.", code="LOCATION_NOT_FOUND")

    existing = db.scalar(
        select(Reservation.id).where(
            Reservation.book_id == payload.book_id,
            Reservation.user_id == user.id,
            Reservation.status.in_(("pending", "ready")),
        )
    )
    if existing:
        raise ConflictError("You already have an active reservation for this book.", code="DUPLICATE_RESERVATION")

    res = Reservation(
        book_id=payload.book_id,
        edition_id=payload.edition_id,
        user_id=user.id,
        pickup_location_id=payload.pickup_location_id,
        status="pending",
        notes=payload.notes.strip(),
    )
    db.add(res)
    db.flush()
    write_audit_log(
        db,
        action="Placed reservation",
        category="hold",
        target_type="reservation",
        target_id=res.id,
        detail=book.title,
        actor=user,
    )
    db.commit()
    return _load(db, res.id)


def update_reservation_status(
    db: Session, reservation_id: str, payload: ReservationStatusUpdate, actor: User
) -> Reservation:
    res = _load(db, reservation_id)
    role_name = actor.role.name if actor.role else ""

    if role_name not in ("librarian", "admin"):
        if res.user_id != actor.id or payload.status != "cancelled":
            raise ForbiddenError("Only librarians/admins may manage reservations; patrons may only cancel their own.")

    if res.status in ("fulfilled", "cancelled", "expired"):
        raise ConflictError(f"Reservation is already finalized ({res.status}).", code="RESERVATION_CLOSED")

    now = datetime.now(timezone.utc)
    if payload.status == "ready":
        if payload.assigned_copy_id:
            copy = db.get(PhysicalCopy, payload.assigned_copy_id)
            if copy is None:
                raise NotFoundError("Assigned copy not found.", code="COPY_NOT_FOUND")
            if copy.status != "available":
                raise ConflictError("Only an available copy can be reserved.", code="COPY_NOT_AVAILABLE")
            copy.status = "reserved"
            res.assigned_copy_id = copy.id
        res.expires_at = now + timedelta(hours=get_settings().hold_expiry_hours)
    elif payload.status == "cancelled" and res.assigned_copy_id:
        copy = db.get(PhysicalCopy, res.assigned_copy_id)
        if copy and copy.status == "reserved":
            copy.status = "available"

    res.status = payload.status
    if payload.notes is not None:
        res.notes = payload.notes.strip()

    write_audit_log(
        db,
        action=f"Reservation -> {payload.status}",
        category="hold",
        target_type="reservation",
        target_id=res.id,
        detail=res.book.title if res.book else res.book_id,
        actor=actor,
    )
    db.commit()
    return _load(db, res.id)


def list_reservations(db: Session, *, user_id: str | None = None, status_filter: str | None = None) -> list[Reservation]:
    stmt = select(Reservation).options(
        joinedload(Reservation.book),
        joinedload(Reservation.user),
        joinedload(Reservation.pickup_location),
    )
    if user_id:
        stmt = stmt.where(Reservation.user_id == user_id)
    if status_filter:
        stmt = stmt.where(Reservation.status == status_filter)
    return list(db.scalars(stmt.order_by(Reservation.created_at.desc())))
