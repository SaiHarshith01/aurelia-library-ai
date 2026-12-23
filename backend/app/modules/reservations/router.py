from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_roles
from app.models.users import User
from app.modules.reservations.schemas import (
    ReservationCreate,
    ReservationOut,
    ReservationStatusUpdate,
)
from app.modules.reservations.service import (
    create_reservation,
    list_reservations,
    to_reservation_out,
    update_reservation_status,
)

router = APIRouter(prefix="/reservations", tags=["Reservations"])


@router.get("/my", response_model=list[ReservationOut])
def my_reservations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ReservationOut]:
    return [to_reservation_out(r) for r in list_reservations(db, user_id=current_user.id)]


@router.get(
    "",
    response_model=list[ReservationOut],
    dependencies=[Depends(require_roles("librarian", "admin"))],
)
def all_reservations(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> list[ReservationOut]:
    return [to_reservation_out(r) for r in list_reservations(db, status_filter=status_filter)]


@router.post("", response_model=ReservationOut, status_code=status.HTTP_201_CREATED)
def post_reservation(
    payload: ReservationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReservationOut:
    return to_reservation_out(create_reservation(db, payload, current_user))


@router.patch("/{reservation_id}", response_model=ReservationOut)
def patch_reservation(
    reservation_id: str,
    payload: ReservationStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReservationOut:
    return to_reservation_out(update_reservation_status(db, reservation_id, payload, current_user))
