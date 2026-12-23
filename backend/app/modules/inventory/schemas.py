from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class LocationCreate(BaseModel):
    campus_branch: str = Field(min_length=2, max_length=120)
    floor: str = Field(min_length=1, max_length=40)
    section: str = Field(min_length=1, max_length=120)
    shelf_code: str = Field(min_length=1, max_length=48)


class LocationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    campus_branch: str
    floor: str
    section: str
    shelf_code: str


class PhysicalCopyCreate(BaseModel):
    edition_id: str
    location_id: str | None = None
    accession_number: str = Field(min_length=2, max_length=64)
    barcode: str | None = Field(default=None, max_length=64)
    status: Literal["available", "in_repair", "reserved", "lost"] = "available"
    condition: Literal["Fine", "Good", "Fair", "Damaged"] = "Fine"


class PhysicalCopyUpdate(BaseModel):
    location_id: str | None = None
    barcode: str | None = Field(default=None, max_length=64)
    status: Literal["available", "checked_out", "reserved", "in_repair", "lost"] | None = None
    condition: Literal["Fine", "Good", "Fair", "Damaged"] | None = None


class PhysicalCopyOut(BaseModel):
    id: str
    edition_id: str
    book_id: str
    book_title: str
    edition_label: str
    accession_number: str
    barcode: str | None
    status: str
    condition: str
    location: LocationOut | None
    last_scanned_at: datetime | None
    created_at: datetime


class BookAvailabilityOut(BaseModel):
    book_id: str
    title: str
    total_copies: int
    available_copies: int
    checked_out_copies: int
    reserved_copies: int
    unavailable_copies: int
    is_available: bool
    copies: list[PhysicalCopyOut]
