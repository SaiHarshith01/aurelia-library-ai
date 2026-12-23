from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class ReservationCreate(BaseModel):
    book_id: str
    edition_id: str | None = None
    pickup_location_id: str | None = None
    notes: str = ""


class ReservationStatusUpdate(BaseModel):
    status: Literal["ready", "fulfilled", "cancelled", "expired"]
    assigned_copy_id: str | None = None
    notes: str | None = None


class ReservationOut(BaseModel):
    id: str
    book_id: str
    book_title: str
    edition_id: str | None
    user_id: str
    user_email: str
    pickup_location_id: str | None
    pickup_branch: str | None
    assigned_copy_id: str | None
    status: str
    expires_at: datetime | None
    notes: str
    created_at: datetime
