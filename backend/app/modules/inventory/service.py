from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, NotFoundError
from app.models.catalogue import Book, BookEdition
from app.models.inventory import LibraryLocation, PhysicalCopy
from app.models.users import User
from app.modules.audit.service import write_audit_log
from app.modules.inventory.schemas import (
    BookAvailabilityOut,
    LocationCreate,
    LocationOut,
    PhysicalCopyCreate,
    PhysicalCopyOut,
    PhysicalCopyUpdate,
)


def to_copy_out(copy: PhysicalCopy) -> PhysicalCopyOut:
    edition = copy.edition
    book = edition.book if edition else None
    return PhysicalCopyOut(
        id=copy.id,
        edition_id=copy.edition_id,
        book_id=book.id if book else "",
        book_title=book.title if book else "",
        edition_label=edition.edition_label if edition else "",
        accession_number=copy.accession_number,
        barcode=copy.barcode,
        status=copy.status,
        condition=copy.condition,
        location=LocationOut.model_validate(copy.location) if copy.location else None,
        last_scanned_at=copy.last_scanned_at,
        created_at=copy.created_at,
    )


def create_location(db: Session, payload: LocationCreate, actor: User) -> LibraryLocation:
    existing = db.scalar(
        select(LibraryLocation.id).where(
            LibraryLocation.campus_branch == payload.campus_branch.strip(),
            LibraryLocation.floor == payload.floor.strip(),
            LibraryLocation.section == payload.section.strip(),
            LibraryLocation.shelf_code == payload.shelf_code.strip(),
        )
    )
    if existing:
        raise ConflictError("Library location slot already exists.", code="DUPLICATE_LOCATION")
    loc = LibraryLocation(
        campus_branch=payload.campus_branch.strip(),
        floor=payload.floor.strip(),
        section=payload.section.strip(),
        shelf_code=payload.shelf_code.strip(),
    )
    db.add(loc)
    db.flush()
    write_audit_log(
        db,
        action="Created location",
        category="inventory",
        target_type="library_location",
        target_id=loc.id,
        detail=f"{loc.campus_branch} / {loc.shelf_code}",
        actor=actor,
    )
    db.commit()
    db.refresh(loc)
    return loc


def add_physical_copy(db: Session, payload: PhysicalCopyCreate, actor: User) -> PhysicalCopy:
    edition = db.get(BookEdition, payload.edition_id)
    if edition is None:
        raise NotFoundError("Book edition not found.", code="EDITION_NOT_FOUND")
    if payload.location_id and db.get(LibraryLocation, payload.location_id) is None:
        raise NotFoundError("Library location not found.", code="LOCATION_NOT_FOUND")

    accession = payload.accession_number.strip()
    if db.scalar(select(PhysicalCopy.id).where(PhysicalCopy.accession_number == accession)):
        raise ConflictError(
            f"Accession number '{accession}' is already assigned.",
            code="DUPLICATE_ACCESSION_NUMBER",
        )
    barcode = payload.barcode.strip() if payload.barcode else None
    if barcode and db.scalar(select(PhysicalCopy.id).where(PhysicalCopy.barcode == barcode)):
        raise ConflictError(f"Barcode '{barcode}' is already assigned.", code="DUPLICATE_BARCODE")

    copy = PhysicalCopy(
        edition_id=payload.edition_id,
        location_id=payload.location_id,
        accession_number=accession,
        barcode=barcode,
        status=payload.status,
        condition=payload.condition,
        last_scanned_at=datetime.now(timezone.utc),
    )
    db.add(copy)
    db.flush()
    write_audit_log(
        db,
        action="Added physical copy",
        category="inventory",
        target_type="physical_copy",
        target_id=copy.id,
        detail=f"Accession {copy.accession_number}",
        actor=actor,
    )
    db.commit()
    return db.scalar(
        select(PhysicalCopy)
        .options(
            joinedload(PhysicalCopy.location),
            joinedload(PhysicalCopy.edition).joinedload(BookEdition.book),
        )
        .where(PhysicalCopy.id == copy.id)
    )  # type: ignore[return-value]


def update_physical_copy(db: Session, copy_id: str, payload: PhysicalCopyUpdate, actor: User) -> PhysicalCopy:
    copy = db.scalar(
        select(PhysicalCopy)
        .options(
            joinedload(PhysicalCopy.location),
            joinedload(PhysicalCopy.edition).joinedload(BookEdition.book),
        )
        .where(PhysicalCopy.id == copy_id)
    )
    if copy is None:
        raise NotFoundError("Physical copy not found.", code="COPY_NOT_FOUND")

    if payload.location_id is not None:
        if payload.location_id and db.get(LibraryLocation, payload.location_id) is None:
            raise NotFoundError("Library location not found.", code="LOCATION_NOT_FOUND")
        copy.location_id = payload.location_id or None
    if payload.barcode is not None:
        barcode = payload.barcode.strip() or None
        if barcode:
            dup = db.scalar(
                select(PhysicalCopy.id).where(PhysicalCopy.barcode == barcode, PhysicalCopy.id != copy_id)
            )
            if dup:
                raise ConflictError(f"Barcode '{barcode}' already in use.", code="DUPLICATE_BARCODE")
        copy.barcode = barcode
    if payload.status is not None:
        copy.status = payload.status
    if payload.condition is not None:
        copy.condition = payload.condition

    copy.last_scanned_at = datetime.now(timezone.utc)
    write_audit_log(
        db,
        action="Updated physical copy",
        category="inventory",
        target_type="physical_copy",
        target_id=copy.id,
        detail=f"{copy.accession_number} -> status={copy.status}",
        actor=actor,
    )
    db.commit()
    return db.scalar(
        select(PhysicalCopy)
        .options(
            joinedload(PhysicalCopy.location),
            joinedload(PhysicalCopy.edition).joinedload(BookEdition.book),
        )
        .where(PhysicalCopy.id == copy.id)
    )  # type: ignore[return-value]


def get_book_availability(db: Session, book_id: str) -> BookAvailabilityOut:
    book = db.get(Book, book_id)
    if book is None:
        raise NotFoundError("Book not found.", code="BOOK_NOT_FOUND")

    copies = list(
        db.scalars(
            select(PhysicalCopy)
            .join(BookEdition, PhysicalCopy.edition_id == BookEdition.id)
            .where(BookEdition.book_id == book_id)
            .options(
                joinedload(PhysicalCopy.location),
                joinedload(PhysicalCopy.edition).joinedload(BookEdition.book),
            )
            .order_by(PhysicalCopy.accession_number)
        )
    )
    total = len(copies)
    available = sum(1 for c in copies if c.status == "available")
    checked_out = sum(1 for c in copies if c.status == "checked_out")
    reserved = sum(1 for c in copies if c.status == "reserved")
    unavailable = total - available - checked_out - reserved

    return BookAvailabilityOut(
        book_id=book.id,
        title=book.title,
        total_copies=total,
        available_copies=available,
        checked_out_copies=checked_out,
        reserved_copies=reserved,
        unavailable_copies=unavailable,
        is_available=available > 0,
        copies=[to_copy_out(c) for c in copies],
    )
