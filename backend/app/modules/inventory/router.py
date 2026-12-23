from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.catalogue import BookEdition
from app.models.inventory import LibraryLocation, PhysicalCopy
from app.models.users import User
from app.modules.inventory.schemas import (
    BookAvailabilityOut,
    LocationCreate,
    LocationOut,
    PhysicalCopyCreate,
    PhysicalCopyOut,
    PhysicalCopyUpdate,
)
from app.modules.inventory.service import (
    add_physical_copy,
    create_location,
    get_book_availability,
    to_copy_out,
    update_physical_copy,
)

router = APIRouter(prefix="/inventory", tags=["Inventory"])


@router.get("/locations", response_model=list[LocationOut])
def list_locations(db: Session = Depends(get_db)) -> list[LocationOut]:
    rows = db.scalars(
        select(LibraryLocation).order_by(LibraryLocation.campus_branch, LibraryLocation.shelf_code)
    ).all()
    return [LocationOut.model_validate(loc) for loc in rows]


@router.post("/locations", response_model=LocationOut, status_code=status.HTTP_201_CREATED)
def post_location(
    payload: LocationCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> LocationOut:
    return LocationOut.model_validate(create_location(db, payload, actor))


@router.get("/copies", response_model=list[PhysicalCopyOut])
def list_copies(
    status_filter: str | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[PhysicalCopyOut]:
    stmt = select(PhysicalCopy).options(
        joinedload(PhysicalCopy.location),
        joinedload(PhysicalCopy.edition).joinedload(BookEdition.book),
    )
    if status_filter:
        stmt = stmt.where(PhysicalCopy.status == status_filter)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            PhysicalCopy.accession_number.ilike(pattern) | PhysicalCopy.barcode.ilike(pattern)
        )
    rows = db.scalars(stmt.order_by(PhysicalCopy.accession_number)).all()
    return [to_copy_out(c) for c in rows]


@router.post("/copies", response_model=PhysicalCopyOut, status_code=status.HTTP_201_CREATED)
def post_copy(
    payload: PhysicalCopyCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> PhysicalCopyOut:
    return to_copy_out(add_physical_copy(db, payload, actor))


@router.patch("/copies/{copy_id}", response_model=PhysicalCopyOut)
def patch_copy(
    copy_id: str,
    payload: PhysicalCopyUpdate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> PhysicalCopyOut:
    return to_copy_out(update_physical_copy(db, copy_id, payload, actor))


@router.get("/books/{book_id}/availability", response_model=BookAvailabilityOut)
def book_availability(book_id: str, db: Session = Depends(get_db)) -> BookAvailabilityOut:
    return get_book_availability(db, book_id)
