from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_roles
from app.models.users import User
from app.modules.borrowings.schemas import BorrowingOut, IssueCopyRequest, ReturnCopyRequest
from app.modules.borrowings.service import issue_copy, list_borrowings, return_copy, to_borrowing_out

router = APIRouter(prefix="/borrowings", tags=["Borrowings"])


@router.get("/my", response_model=list[BorrowingOut])
def my_borrowings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BorrowingOut]:
    return [to_borrowing_out(b) for b in list_borrowings(db, borrower_id=current_user.id)]


@router.get(
    "",
    response_model=list[BorrowingOut],
    dependencies=[Depends(require_roles("librarian", "admin"))],
)
def get_borrowings(
    borrower_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> list[BorrowingOut]:
    return [
        to_borrowing_out(b)
        for b in list_borrowings(db, borrower_id=borrower_id, status_filter=status_filter)
    ]


@router.post("/issue", response_model=BorrowingOut, status_code=status.HTTP_201_CREATED)
def post_issue(
    payload: IssueCopyRequest,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> BorrowingOut:
    return to_borrowing_out(issue_copy(db, payload, actor))


@router.post("/{borrowing_id}/return", response_model=BorrowingOut)
def post_return(
    borrowing_id: str,
    payload: ReturnCopyRequest | None = None,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> BorrowingOut:
    return to_borrowing_out(return_copy(db, borrowing_id, actor, payload.notes if payload else ""))
