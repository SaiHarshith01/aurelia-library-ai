from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.catalogue import Author, Category, Publisher, Subject
from app.models.users import User
from app.modules.catalogue.schemas import (
    AuthorCreate,
    AuthorOut,
    BookCreate,
    BookListResponse,
    BookOut,
    BookUpdate,
    CategoryCreate,
    CategoryOut,
    EditionCreate,
    EditionOut,
    EditionUpdate,
    ImportCommitResponse,
    ImportPreviewResponse,
    PublisherCreate,
    PublisherOut,
    SubjectCreate,
    SubjectOut,
)
from app.modules.catalogue.service import (
    commit_csv_import,
    create_author,
    create_book,
    create_category,
    create_edition,
    create_publisher,
    create_subject,
    get_book,
    list_books,
    parse_and_validate_csv,
    to_book_out,
    update_book,
    update_edition,
)

router = APIRouter(prefix="/catalogue", tags=["Catalogue"])


def _edition_to_out(ed) -> EditionOut:
    return EditionOut(
        id=ed.id,
        book_id=ed.book_id,
        edition_label=ed.edition_label,
        isbn13=ed.isbn13,
        isbn10=ed.isbn10,
        publisher_id=ed.publisher_id,
        publisher_name=ed.publisher.name if ed.publisher else None,
        publication_year=ed.publication_year,
        pages=ed.pages,
        format=ed.format,
        imprint_label=ed.imprint_label,
        cover_palette=ed.cover_palette,
        copies=[],
    )


# ---------------- Books ----------------
@router.get("/books", response_model=BookListResponse)
def get_books(
    department_id: str | None = Query(default=None),
    category_id: str | None = Query(default=None),
    subject_id: str | None = Query(default=None),
    approval_status: str | None = Query(default=None),
    available_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> BookListResponse:
    items, total = list_books(
        db,
        department_id=department_id,
        category_id=category_id,
        subject_id=subject_id,
        approval_status=approval_status,
        available_only=available_only,
        page=page,
        page_size=page_size,
    )
    return BookListResponse(
        items=[to_book_out(b) for b in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/books/{book_id}", response_model=BookOut)
def get_book_detail(book_id: str, db: Session = Depends(get_db)) -> BookOut:
    return to_book_out(get_book(db, book_id))


@router.post("/books", response_model=BookOut, status_code=status.HTTP_201_CREATED)
def post_book(
    payload: BookCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> BookOut:
    return to_book_out(create_book(db, payload, actor))


@router.patch("/books/{book_id}", response_model=BookOut)
def patch_book(
    book_id: str,
    payload: BookUpdate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> BookOut:
    return to_book_out(update_book(db, book_id, payload, actor))


# ---------------- Editions ----------------
@router.post("/books/{book_id}/editions", response_model=EditionOut, status_code=status.HTTP_201_CREATED)
def post_edition(
    book_id: str,
    payload: EditionCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> EditionOut:
    return _edition_to_out(create_edition(db, book_id, payload, actor))


@router.patch("/editions/{edition_id}", response_model=EditionOut)
def patch_edition(
    edition_id: str,
    payload: EditionUpdate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> EditionOut:
    return _edition_to_out(update_edition(db, edition_id, payload, actor))


# ---------------- Authors, Subjects, Categories, Publishers ----------------
@router.get("/authors", response_model=list[AuthorOut])
def get_authors(db: Session = Depends(get_db)) -> list[AuthorOut]:
    return [AuthorOut.model_validate(a) for a in db.scalars(select(Author).order_by(Author.full_name))]


@router.post("/authors", response_model=AuthorOut, status_code=status.HTTP_201_CREATED)
def post_author(
    payload: AuthorCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> AuthorOut:
    return AuthorOut.model_validate(create_author(db, payload, actor))


@router.get("/subjects", response_model=list[SubjectOut])
def get_subjects(db: Session = Depends(get_db)) -> list[SubjectOut]:
    return [SubjectOut.model_validate(s) for s in db.scalars(select(Subject).order_by(Subject.name))]


@router.post("/subjects", response_model=SubjectOut, status_code=status.HTTP_201_CREATED)
def post_subject(
    payload: SubjectCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> SubjectOut:
    return SubjectOut.model_validate(create_subject(db, payload, actor))


@router.get("/categories", response_model=list[CategoryOut])
def get_categories(db: Session = Depends(get_db)) -> list[CategoryOut]:
    return [CategoryOut.model_validate(c) for c in db.scalars(select(Category).order_by(Category.name))]


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def post_category(
    payload: CategoryCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> CategoryOut:
    return CategoryOut.model_validate(create_category(db, payload, actor))


@router.get("/publishers", response_model=list[PublisherOut])
def get_publishers(db: Session = Depends(get_db)) -> list[PublisherOut]:
    return [PublisherOut.model_validate(p) for p in db.scalars(select(Publisher).order_by(Publisher.name))]


@router.post("/publishers", response_model=PublisherOut, status_code=status.HTTP_201_CREATED)
def post_publisher(
    payload: PublisherCreate,
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> PublisherOut:
    return PublisherOut.model_validate(create_publisher(db, payload, actor))


# ---------------- Bulk CSV Import ----------------
@router.post(
    "/import/preview",
    response_model=ImportPreviewResponse,
    dependencies=[Depends(require_roles("librarian", "admin"))],
)
async def preview_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> ImportPreviewResponse:
    return parse_and_validate_csv(db, await file.read())


@router.post("/import/commit", response_model=ImportCommitResponse)
async def commit_import(
    file: UploadFile = File(...),
    actor: User = Depends(require_roles("librarian", "admin")),
    db: Session = Depends(get_db),
) -> ImportCommitResponse:
    return commit_csv_import(db, await file.read(), actor)
