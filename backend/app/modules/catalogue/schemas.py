from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.validators import validate_isbn


class AuthorCreate(BaseModel):
    full_name: str = Field(min_length=1, max_length=180)
    sort_name: str | None = None
    orcid: str | None = None


class AuthorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    full_name: str
    sort_name: str | None
    orcid: str | None


class SubjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    scheme: str = "LOCAL"


class SubjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    scheme: str


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str = ""


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    description: str


class PublisherCreate(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    website: str | None = None
    country: str | None = None


class PublisherOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    website: str | None
    country: str | None


class EditionCreate(BaseModel):
    edition_label: str = Field(default="1st Edition", min_length=1, max_length=80)
    isbn: str | None = None
    publisher_id: str | None = None
    publisher_name: str | None = None
    publication_year: int = Field(ge=1450, le=2100)
    pages: int = Field(default=0, ge=0)
    format: str = "Print"
    imprint_label: str = ""
    cover_palette: str = "teal"

    @field_validator("isbn")
    @classmethod
    def check_isbn(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        return validate_isbn(value)


class EditionUpdate(BaseModel):
    edition_label: str | None = Field(default=None, min_length=1, max_length=80)
    isbn: str | None = None
    publisher_id: str | None = None
    publication_year: int | None = Field(default=None, ge=1450, le=2100)
    pages: int | None = Field(default=None, ge=0)
    format: str | None = None
    imprint_label: str | None = None
    cover_palette: str | None = None

    @field_validator("isbn")
    @classmethod
    def check_isbn(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        return validate_isbn(value)


class CopySummaryOut(BaseModel):
    id: str
    edition_id: str
    accession_number: str
    barcode: str | None
    status: str
    condition: str
    campus_branch: str | None
    floor: str | None
    section: str | None
    shelf_code: str | None
    last_scanned_at: datetime | None


class EditionOut(BaseModel):
    id: str
    book_id: str
    edition_label: str
    isbn13: str | None
    isbn10: str | None
    publisher_id: str | None
    publisher_name: str | None
    publication_year: int
    pages: int
    format: str
    imprint_label: str
    cover_palette: str
    copies: list[CopySummaryOut] = Field(default_factory=list)


class AvailabilityOut(BaseModel):
    total_copies: int
    available_copies: int
    checked_out_copies: int
    reserved_copies: int
    unavailable_copies: int
    is_available: bool


class BookCreate(BaseModel):
    title: str = Field(min_length=1, max_length=320)
    subtitle: str | None = None
    call_number: str = ""
    language: str = "English"
    description: str = ""
    academic_level: Literal["Introductory", "Intermediate", "Advanced", "Graduate"] = "Intermediate"
    department_id: str | None = None
    category_id: str | None = None
    category_name: str | None = None
    author_ids: list[str] = Field(default_factory=list)
    author_names: list[str] = Field(default_factory=list)
    subject_ids: list[str] = Field(default_factory=list)
    subject_names: list[str] = Field(default_factory=list)
    approval_status: Literal["approved", "pending_review", "needs_metadata", "archived"] = "pending_review"
    processing_stage: Literal["ordered", "received", "cataloging", "shelved", "published"] = "cataloging"
    is_ebook_available: bool = False
    initial_edition: EditionCreate | None = None


class BookUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=320)
    subtitle: str | None = None
    call_number: str | None = None
    language: str | None = None
    description: str | None = None
    academic_level: Literal["Introductory", "Intermediate", "Advanced", "Graduate"] | None = None
    department_id: str | None = None
    category_id: str | None = None
    author_ids: list[str] | None = None
    author_names: list[str] | None = None
    subject_ids: list[str] | None = None
    subject_names: list[str] | None = None
    approval_status: Literal["approved", "pending_review", "needs_metadata", "archived"] | None = None
    processing_stage: Literal["ordered", "received", "cataloging", "shelved", "published"] | None = None
    is_ebook_available: bool | None = None


class BookOut(BaseModel):
    id: str
    title: str
    subtitle: str | None
    call_number: str
    language: str
    description: str
    academic_level: str
    department_id: str | None
    department_name: str | None
    department_code: str | None
    category_id: str | None
    category_name: str | None
    approval_status: str
    processing_stage: str
    is_ebook_available: bool
    authors: list[AuthorOut]
    subjects: list[SubjectOut]
    editions: list[EditionOut]
    availability: AvailabilityOut
    created_at: datetime
    updated_at: datetime


class BookListResponse(BaseModel):
    items: list[BookOut]
    total: int
    page: int
    page_size: int


class ImportRowResult(BaseModel):
    row_number: int
    title: str
    authors: list[str]
    isbn: str | None
    accession_number: str | None
    publisher: str | None
    publication_year: int | None
    category: str | None
    department_code: str | None
    edition_label: str
    valid: bool
    errors: list[str] = Field(default_factory=list)


class ImportPreviewResponse(BaseModel):
    total_rows: int
    valid_count: int
    invalid_count: int
    rows: list[ImportRowResult]


class ImportCommitResponse(BaseModel):
    imported_books: int
    imported_editions: int
    imported_copies: int
    skipped_rows: int
    errors: list[ImportRowResult] = Field(default_factory=list)
