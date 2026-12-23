from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.validators import normalize_isbn
from app.models.catalogue import (
    Author,
    Book,
    BookAuthor,
    BookEdition,
    BookSubject,
    Category,
    Publisher,
    Subject,
)
from app.models.inventory import PhysicalCopy
from app.modules.catalogue.service import _book_load_options
from app.modules.search.schemas import SearchMode


def search_catalogue(
    db: Session,
    *,
    query: str = "",
    mode: SearchMode = "all",
    department_id: str | None = None,
    category_id: str | None = None,
    subject_id: str | None = None,
    publisher_id: str | None = None,
    year_min: int | None = None,
    year_max: int | None = None,
    available_only: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Book], int]:
    """
    Traditional lexical catalogue search across title, author, ISBN, subject,
    category, and publisher. Uses PostgreSQL to_tsvector/plainto_tsquery backed
    by GIN indexes when running on PostgreSQL, with portable ILIKE fallback.
    No embeddings, semantic search, or LLM routing.
    """
    q = query.strip()
    is_postgres = db.bind is not None and db.bind.dialect.name == "postgresql"

    stmt = select(Book).options(*_book_load_options()).where(Book.approval_status != "archived")
    count_stmt = select(func.count(func.distinct(Book.id))).where(Book.approval_status != "archived")

    filters = []

    if q:
        pattern = f"%{q}%"
        clean_isbn = normalize_isbn(q)
        isbn_pattern = f"%{clean_isbn}%"

        if mode == "isbn":
            ed_subq = select(BookEdition.book_id).where(
                or_(BookEdition.isbn13.ilike(isbn_pattern), BookEdition.isbn10.ilike(isbn_pattern))
            )
            filters.append(Book.id.in_(ed_subq))
        elif mode == "title":
            if is_postgres:
                ts_vec = func.to_tsvector(
                    "english",
                    func.coalesce(Book.title, "") + " " + func.coalesce(Book.subtitle, ""),
                )
                filters.append(
                    or_(
                        ts_vec.op("@@")(func.plainto_tsquery("english", q)),
                        Book.title.ilike(pattern),
                        Book.subtitle.ilike(pattern),
                    )
                )
            else:
                filters.append(or_(Book.title.ilike(pattern), Book.subtitle.ilike(pattern)))
        elif mode == "author":
            auth_subq = (
                select(BookAuthor.book_id)
                .join(Author, Author.id == BookAuthor.author_id)
                .where(Author.full_name.ilike(pattern))
            )
            filters.append(Book.id.in_(auth_subq))
        elif mode == "subject":
            subj_subq = (
                select(BookSubject.book_id)
                .join(Subject, Subject.id == BookSubject.subject_id)
                .where(Subject.name.ilike(pattern))
            )
            filters.append(Book.id.in_(subj_subq))
        elif mode == "category":
            cat_subq = select(Category.id).where(Category.name.ilike(pattern))
            filters.append(Book.category_id.in_(cat_subq))
        elif mode == "publisher":
            pub_subq = (
                select(BookEdition.book_id)
                .join(Publisher, Publisher.id == BookEdition.publisher_id)
                .where(Publisher.name.ilike(pattern))
            )
            filters.append(Book.id.in_(pub_subq))
        else:  # 'all'
            auth_subq = (
                select(BookAuthor.book_id)
                .join(Author, Author.id == BookAuthor.author_id)
                .where(Author.full_name.ilike(pattern))
            )
            subj_subq = (
                select(BookSubject.book_id)
                .join(Subject, Subject.id == BookSubject.subject_id)
                .where(Subject.name.ilike(pattern))
            )
            cat_subq = select(Category.id).where(Category.name.ilike(pattern))
            pub_subq = (
                select(BookEdition.book_id)
                .join(Publisher, Publisher.id == BookEdition.publisher_id)
                .where(Publisher.name.ilike(pattern))
            )
            ed_isbn_subq = select(BookEdition.book_id).where(
                or_(BookEdition.isbn13.ilike(isbn_pattern), BookEdition.isbn10.ilike(isbn_pattern))
            )
            clauses = [
                Book.title.ilike(pattern),
                Book.subtitle.ilike(pattern),
                Book.description.ilike(pattern),
                Book.call_number.ilike(pattern),
                Book.id.in_(auth_subq),
                Book.id.in_(subj_subq),
                Book.category_id.in_(cat_subq),
                Book.id.in_(pub_subq),
                Book.id.in_(ed_isbn_subq),
            ]
            if is_postgres:
                ts_vec = func.to_tsvector(
                    "english",
                    func.coalesce(Book.title, "")
                    + " "
                    + func.coalesce(Book.subtitle, "")
                    + " "
                    + func.coalesce(Book.description, ""),
                )
                clauses.append(ts_vec.op("@@")(func.plainto_tsquery("english", q)))
            filters.append(or_(*clauses))

    if department_id:
        filters.append(Book.department_id == department_id)
    if category_id:
        filters.append(Book.category_id == category_id)
    if subject_id:
        filters.append(
            Book.id.in_(select(BookSubject.book_id).where(BookSubject.subject_id == subject_id))
        )
    if publisher_id:
        filters.append(
            Book.id.in_(
                select(BookEdition.book_id).where(BookEdition.publisher_id == publisher_id)
            )
        )
    if year_min is not None:
        filters.append(
            Book.id.in_(
                select(BookEdition.book_id).where(BookEdition.publication_year >= year_min)
            )
        )
    if year_max is not None:
        filters.append(
            Book.id.in_(
                select(BookEdition.book_id).where(BookEdition.publication_year <= year_max)
            )
        )
    if available_only:
        filters.append(
            Book.id.in_(
                select(BookEdition.book_id)
                .join(PhysicalCopy, PhysicalCopy.edition_id == BookEdition.id)
                .where(PhysicalCopy.status == "available")
            )
        )

    for flt in filters:
        stmt = stmt.where(flt)
        count_stmt = count_stmt.where(flt)

    total = db.scalar(count_stmt) or 0
    books = list(
        db.scalars(
            stmt.order_by(Book.title.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).unique()
    )
    return books, total
