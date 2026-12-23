from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.catalogue.service import to_book_out
from app.modules.search.schemas import SearchMode, SearchResponse
from app.modules.search.service import search_catalogue

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("", response_model=SearchResponse)
def search_books(
    q: str = Query(default="", description="Search text (title, author, ISBN, subject, category, or publisher)"),
    mode: SearchMode = Query(default="all"),
    department_id: str | None = Query(default=None),
    category_id: str | None = Query(default=None),
    subject_id: str | None = Query(default=None),
    publisher_id: str | None = Query(default=None),
    year_min: int | None = Query(default=None, ge=1450, le=2100),
    year_max: int | None = Query(default=None, ge=1450, le=2100),
    available_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> SearchResponse:
    books, total = search_catalogue(
        db,
        query=q,
        mode=mode,
        department_id=department_id,
        category_id=category_id,
        subject_id=subject_id,
        publisher_id=publisher_id,
        year_min=year_min,
        year_max=year_max,
        available_only=available_only,
        page=page,
        page_size=page_size,
    )
    return SearchResponse(
        query=q,
        mode=mode,
        total=total,
        page=page,
        page_size=page_size,
        items=[to_book_out(b) for b in books],
    )
