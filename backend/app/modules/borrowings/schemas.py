from datetime import datetime

from pydantic import BaseModel, Field


class IssueCopyRequest(BaseModel):
    copy_id: str
    borrower_id: str
    loan_days: int | None = Field(default=None, ge=1, le=180)
    notes: str = ""


class ReturnCopyRequest(BaseModel):
    notes: str = ""


class BorrowingOut(BaseModel):
    id: str
    copy_id: str
    accession_number: str
    book_id: str
    book_title: str
    borrower_id: str
    borrower_email: str
    issued_by_id: str
    returned_to_id: str | None
    issued_at: datetime
    due_at: datetime
    returned_at: datetime | None
    renewal_count: int
    status: str
    notes: str
