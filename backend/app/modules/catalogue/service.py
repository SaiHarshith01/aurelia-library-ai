import csv
import io

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.core.validators import validate_isbn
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
from app.models.departments import Department
from app.models.inventory import PhysicalCopy
from app.models.users import User
from app.modules.audit.service import write_audit_log
from app.modules.catalogue.schemas import (
    AuthorCreate,
    AuthorOut,
    AvailabilityOut,
    BookCreate,
    BookOut,
    BookUpdate,
    CategoryCreate,
    CopySummaryOut,
    EditionCreate,
    EditionOut,
    EditionUpdate,
    ImportCommitResponse,
    ImportPreviewResponse,
    ImportRowResult,
    PublisherCreate,
    SubjectCreate,
    SubjectOut,
)


def _book_load_options():
    return (
        joinedload(Book.department),
        joinedload(Book.category),
        selectinload(Book.author_links).joinedload(BookAuthor.author),
        selectinload(Book.subject_links).joinedload(BookSubject.subject),
        selectinload(Book.editions).joinedload(BookEdition.publisher),
        selectinload(Book.editions).selectinload(BookEdition.copies).joinedload(PhysicalCopy.location),
    )


def compute_availability(book: Book) -> AvailabilityOut:
    """Derive availability strictly from physical_copies across all editions."""
    total = available = checked_out = reserved = unavailable = 0
    for edition in book.editions:
        for copy in edition.copies:
            total += 1
            if copy.status == "available":
                available += 1
            elif copy.status == "checked_out":
                checked_out += 1
            elif copy.status == "reserved":
                reserved += 1
            else:
                unavailable += 1
    return AvailabilityOut(
        total_copies=total,
        available_copies=available,
        checked_out_copies=checked_out,
        reserved_copies=reserved,
        unavailable_copies=unavailable,
        is_available=available > 0,
    )


def to_book_out(book: Book) -> BookOut:
    editions_out: list[EditionOut] = []
    for ed in sorted(book.editions, key=lambda e: (e.publication_year, e.edition_label), reverse=True):
        copies_out = [
            CopySummaryOut(
                id=c.id,
                edition_id=c.edition_id,
                accession_number=c.accession_number,
                barcode=c.barcode,
                status=c.status,
                condition=c.condition,
                campus_branch=c.location.campus_branch if c.location else None,
                floor=c.location.floor if c.location else None,
                section=c.location.section if c.location else None,
                shelf_code=c.location.shelf_code if c.location else None,
                last_scanned_at=c.last_scanned_at,
            )
            for c in sorted(ed.copies, key=lambda item: item.accession_number)
        ]
        editions_out.append(
            EditionOut(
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
                copies=copies_out,
            )
        )

    return BookOut(
        id=book.id,
        title=book.title,
        subtitle=book.subtitle,
        call_number=book.call_number,
        language=book.language,
        description=book.description,
        academic_level=book.academic_level,
        department_id=book.department_id,
        department_name=book.department.name if book.department else None,
        department_code=book.department.code if book.department else None,
        category_id=book.category_id,
        category_name=book.category.name if book.category else None,
        approval_status=book.approval_status,
        processing_stage=book.processing_stage,
        is_ebook_available=book.is_ebook_available,
        authors=[
            AuthorOut.model_validate(link.author)
            for link in sorted(book.author_links, key=lambda l: l.author_order)
        ],
        subjects=[SubjectOut.model_validate(link.subject) for link in book.subject_links],
        editions=editions_out,
        availability=compute_availability(book),
        created_at=book.created_at,
        updated_at=book.updated_at,
    )


def _split_isbn(normalized: str | None) -> tuple[str | None, str | None]:
    if not normalized:
        return None, None
    return (normalized, None) if len(normalized) == 13 else (None, normalized)


def _ensure_unique_isbn(db: Session, isbn13: str | None, isbn10: str | None, exclude_edition_id: str | None = None) -> None:
    if isbn13:
        stmt = select(BookEdition.id).where(BookEdition.isbn13 == isbn13)
        if exclude_edition_id:
            stmt = stmt.where(BookEdition.id != exclude_edition_id)
        if db.scalar(stmt):
            raise ConflictError(f"ISBN-13 '{isbn13}' already exists in catalogue.", code="DUPLICATE_ISBN")
    if isbn10:
        stmt = select(BookEdition.id).where(BookEdition.isbn10 == isbn10)
        if exclude_edition_id:
            stmt = stmt.where(BookEdition.id != exclude_edition_id)
        if db.scalar(stmt):
            raise ConflictError(f"ISBN-10 '{isbn10}' already exists in catalogue.", code="DUPLICATE_ISBN")


def _get_or_create_author(db: Session, full_name: str) -> Author:
    cleaned = full_name.strip()
    existing = db.scalar(select(Author).where(func.lower(Author.full_name) == cleaned.lower()))
    if existing:
        return existing
    author = Author(full_name=cleaned)
    db.add(author)
    db.flush()
    return author


def _get_or_create_subject(db: Session, name: str) -> Subject:
    cleaned = name.strip()
    existing = db.scalar(select(Subject).where(func.lower(Subject.name) == cleaned.lower()))
    if existing:
        return existing
    subject = Subject(name=cleaned)
    db.add(subject)
    db.flush()
    return subject


def _get_or_create_category(db: Session, name: str) -> Category:
    cleaned = name.strip()
    existing = db.scalar(select(Category).where(func.lower(Category.name) == cleaned.lower()))
    if existing:
        return existing
    category = Category(name=cleaned)
    db.add(category)
    db.flush()
    return category


def _get_or_create_publisher(db: Session, name: str) -> Publisher:
    cleaned = name.strip()
    existing = db.scalar(select(Publisher).where(func.lower(Publisher.name) == cleaned.lower()))
    if existing:
        return existing
    publisher = Publisher(name=cleaned)
    db.add(publisher)
    db.flush()
    return publisher


def _sync_authors(db: Session, book: Book, author_ids: list[str] | None, author_names: list[str] | None) -> None:
    if author_ids is None and author_names is None:
        return
    book.author_links.clear()
    db.flush()
    seen: set[str] = set()
    order = 1
    for aid in author_ids or []:
        author = db.get(Author, aid)
        if author is None:
            raise NotFoundError(f"Author '{aid}' not found.", code="AUTHOR_NOT_FOUND")
        if author.id not in seen:
            db.add(BookAuthor(book_id=book.id, author_id=author.id, author_order=order))
            seen.add(author.id)
            order += 1
    for name in author_names or []:
        if not name.strip():
            continue
        author = _get_or_create_author(db, name)
        if author.id not in seen:
            db.add(BookAuthor(book_id=book.id, author_id=author.id, author_order=order))
            seen.add(author.id)
            order += 1


def _sync_subjects(db: Session, book: Book, subject_ids: list[str] | None, subject_names: list[str] | None) -> None:
    if subject_ids is None and subject_names is None:
        return
    book.subject_links.clear()
    db.flush()
    seen: set[str] = set()
    for sid in subject_ids or []:
        subj = db.get(Subject, sid)
        if subj is None:
            raise NotFoundError(f"Subject '{sid}' not found.", code="SUBJECT_NOT_FOUND")
        if subj.id not in seen:
            db.add(BookSubject(book_id=book.id, subject_id=subj.id))
            seen.add(subj.id)
    for name in subject_names or []:
        if not name.strip():
            continue
        subj = _get_or_create_subject(db, name)
        if subj.id not in seen:
            db.add(BookSubject(book_id=book.id, subject_id=subj.id))
            seen.add(subj.id)


def get_book(db: Session, book_id: str) -> Book:
    book = db.scalar(select(Book).options(*_book_load_options()).where(Book.id == book_id))
    if book is None:
        raise NotFoundError("Book record not found.", code="BOOK_NOT_FOUND")
    return book


def list_books(
    db: Session,
    *,
    department_id: str | None = None,
    category_id: str | None = None,
    subject_id: str | None = None,
    approval_status: str | None = None,
    available_only: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Book], int]:
    stmt = select(Book).options(*_book_load_options())
    count_stmt = select(func.count(func.distinct(Book.id)))

    if department_id:
        stmt = stmt.where(Book.department_id == department_id)
        count_stmt = count_stmt.where(Book.department_id == department_id)
    if category_id:
        stmt = stmt.where(Book.category_id == category_id)
        count_stmt = count_stmt.where(Book.category_id == category_id)
    if approval_status:
        stmt = stmt.where(Book.approval_status == approval_status)
        count_stmt = count_stmt.where(Book.approval_status == approval_status)
    if subject_id:
        stmt = stmt.join(BookSubject, BookSubject.book_id == Book.id).where(BookSubject.subject_id == subject_id)
        count_stmt = count_stmt.join(BookSubject, BookSubject.book_id == Book.id).where(BookSubject.subject_id == subject_id)
    if available_only:
        avail_subq = (
            select(BookEdition.book_id)
            .join(PhysicalCopy, PhysicalCopy.edition_id == BookEdition.id)
            .where(PhysicalCopy.status == "available")
            .distinct()
        )
        stmt = stmt.where(Book.id.in_(avail_subq))
        count_stmt = count_stmt.where(Book.id.in_(avail_subq))

    total = db.scalar(count_stmt) or 0
    books = list(
        db.scalars(
            stmt.order_by(Book.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).unique()
    )
    return books, total


def create_book(db: Session, payload: BookCreate, actor: User) -> Book:
    if payload.department_id and db.get(Department, payload.department_id) is None:
        raise NotFoundError("Department not found.", code="DEPARTMENT_NOT_FOUND")

    category_id = payload.category_id
    if category_id and db.get(Category, category_id) is None:
        raise NotFoundError("Category not found.", code="CATEGORY_NOT_FOUND")
    if not category_id and payload.category_name:
        category_id = _get_or_create_category(db, payload.category_name).id

    book = Book(
        title=payload.title.strip(),
        subtitle=payload.subtitle.strip() if payload.subtitle else None,
        call_number=payload.call_number.strip(),
        language=payload.language.strip(),
        description=payload.description.strip(),
        academic_level=payload.academic_level,
        department_id=payload.department_id,
        category_id=category_id,
        approval_status=payload.approval_status,
        processing_stage=payload.processing_stage,
        is_ebook_available=payload.is_ebook_available,
        created_by_id=actor.id,
    )
    db.add(book)
    db.flush()

    _sync_authors(db, book, payload.author_ids, payload.author_names)
    _sync_subjects(db, book, payload.subject_ids, payload.subject_names)

    if payload.initial_edition is not None:
        _add_edition_internal(db, book.id, payload.initial_edition)

    write_audit_log(
        db,
        action="Created book",
        category="catalogue",
        target_type="book",
        target_id=book.id,
        detail=book.title,
        actor=actor,
    )
    db.commit()
    return get_book(db, book.id)


def update_book(db: Session, book_id: str, payload: BookUpdate, actor: User) -> Book:
    book = get_book(db, book_id)

    if payload.department_id is not None:
        if payload.department_id and db.get(Department, payload.department_id) is None:
            raise NotFoundError("Department not found.", code="DEPARTMENT_NOT_FOUND")
        book.department_id = payload.department_id or None
    if payload.category_id is not None:
        if payload.category_id and db.get(Category, payload.category_id) is None:
            raise NotFoundError("Category not found.", code="CATEGORY_NOT_FOUND")
        book.category_id = payload.category_id or None

    for field in (
        "title",
        "subtitle",
        "call_number",
        "language",
        "description",
        "academic_level",
        "approval_status",
        "processing_stage",
        "is_ebook_available",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(book, field, val.strip() if isinstance(val, str) else val)

    _sync_authors(db, book, payload.author_ids, payload.author_names)
    _sync_subjects(db, book, payload.subject_ids, payload.subject_names)

    write_audit_log(
        db,
        action="Updated book",
        category="catalogue",
        target_type="book",
        target_id=book.id,
        detail=book.title,
        actor=actor,
    )
    db.commit()
    return get_book(db, book.id)


def _add_edition_internal(db: Session, book_id: str, payload: EditionCreate) -> BookEdition:
    isbn13, isbn10 = _split_isbn(payload.isbn)
    _ensure_unique_isbn(db, isbn13, isbn10)

    publisher_id = payload.publisher_id
    if publisher_id and db.get(Publisher, publisher_id) is None:
        raise NotFoundError("Publisher not found.", code="PUBLISHER_NOT_FOUND")
    if not publisher_id and payload.publisher_name:
        publisher_id = _get_or_create_publisher(db, payload.publisher_name).id

    edition = BookEdition(
        book_id=book_id,
        publisher_id=publisher_id,
        edition_label=payload.edition_label.strip(),
        isbn13=isbn13,
        isbn10=isbn10,
        publication_year=payload.publication_year,
        pages=payload.pages,
        format=payload.format,
        imprint_label=payload.imprint_label.strip(),
        cover_palette=payload.cover_palette,
    )
    db.add(edition)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Duplicate edition or ISBN constraint violated.", code="DUPLICATE_EDITION") from exc
    return edition


def create_edition(db: Session, book_id: str, payload: EditionCreate, actor: User) -> BookEdition:
    book = db.get(Book, book_id)
    if book is None:
        raise NotFoundError("Book not found.", code="BOOK_NOT_FOUND")
    edition = _add_edition_internal(db, book_id, payload)
    write_audit_log(
        db,
        action="Added edition",
        category="catalogue",
        target_type="book_edition",
        target_id=edition.id,
        detail=f"{book.title} ({edition.edition_label})",
        actor=actor,
    )
    db.commit()
    return db.scalar(
        select(BookEdition)
        .options(joinedload(BookEdition.publisher), selectinload(BookEdition.copies).joinedload(PhysicalCopy.location))
        .where(BookEdition.id == edition.id)
    )  # type: ignore[return-value]


def update_edition(db: Session, edition_id: str, payload: EditionUpdate, actor: User) -> BookEdition:
    edition = db.get(BookEdition, edition_id)
    if edition is None:
        raise NotFoundError("Edition not found.", code="EDITION_NOT_FOUND")

    if payload.isbn is not None:
        isbn13, isbn10 = _split_isbn(payload.isbn)
        _ensure_unique_isbn(db, isbn13, isbn10, exclude_edition_id=edition_id)
        edition.isbn13 = isbn13
        edition.isbn10 = isbn10
    if payload.publisher_id is not None:
        if payload.publisher_id and db.get(Publisher, payload.publisher_id) is None:
            raise NotFoundError("Publisher not found.", code="PUBLISHER_NOT_FOUND")
        edition.publisher_id = payload.publisher_id or None

    for field in ("edition_label", "publication_year", "pages", "format", "imprint_label", "cover_palette"):
        val = getattr(payload, field)
        if val is not None:
            setattr(edition, field, val)

    write_audit_log(
        db,
        action="Updated edition",
        category="catalogue",
        target_type="book_edition",
        target_id=edition.id,
        detail=edition.edition_label,
        actor=actor,
    )
    db.commit()
    return db.scalar(
        select(BookEdition)
        .options(joinedload(BookEdition.publisher), selectinload(BookEdition.copies).joinedload(PhysicalCopy.location))
        .where(BookEdition.id == edition.id)
    )  # type: ignore[return-value]


# Authority CRUD helpers
def create_author(db: Session, payload: AuthorCreate, actor: User) -> Author:
    if payload.orcid and db.scalar(select(Author.id).where(Author.orcid == payload.orcid)):
        raise ConflictError("ORCID already registered.", code="ORCID_EXISTS")
    author = Author(
        full_name=payload.full_name.strip(),
        sort_name=payload.sort_name.strip() if payload.sort_name else None,
        orcid=payload.orcid.strip() if payload.orcid else None,
    )
    db.add(author)
    db.flush()
    write_audit_log(db, action="Created author", category="catalogue", target_type="author", target_id=author.id, detail=author.full_name, actor=actor)
    db.commit()
    db.refresh(author)
    return author


def create_subject(db: Session, payload: SubjectCreate, actor: User) -> Subject:
    if db.scalar(select(Subject.id).where(func.lower(Subject.name) == payload.name.strip().lower())):
        raise ConflictError("Subject already exists.", code="SUBJECT_EXISTS")
    subject = Subject(name=payload.name.strip(), scheme=payload.scheme.strip())
    db.add(subject)
    db.flush()
    write_audit_log(db, action="Created subject", category="catalogue", target_type="subject", target_id=subject.id, detail=subject.name, actor=actor)
    db.commit()
    db.refresh(subject)
    return subject


def create_category(db: Session, payload: CategoryCreate, actor: User) -> Category:
    if db.scalar(select(Category.id).where(func.lower(Category.name) == payload.name.strip().lower())):
        raise ConflictError("Category already exists.", code="CATEGORY_EXISTS")
    category = Category(name=payload.name.strip(), description=payload.description.strip())
    db.add(category)
    db.flush()
    write_audit_log(db, action="Created category", category="catalogue", target_type="category", target_id=category.id, detail=category.name, actor=actor)
    db.commit()
    db.refresh(category)
    return category


def create_publisher(db: Session, payload: PublisherCreate, actor: User) -> Publisher:
    if db.scalar(select(Publisher.id).where(func.lower(Publisher.name) == payload.name.strip().lower())):
        raise ConflictError("Publisher already exists.", code="PUBLISHER_EXISTS")
    publisher = Publisher(name=payload.name.strip(), website=payload.website, country=payload.country)
    db.add(publisher)
    db.flush()
    write_audit_log(db, action="Created publisher", category="catalogue", target_type="publisher", target_id=publisher.id, detail=publisher.name, actor=actor)
    db.commit()
    db.refresh(publisher)
    return publisher


# Bulk CSV Import with Preview & Duplicate Detection
def parse_and_validate_csv(db: Session, raw_bytes: bytes) -> ImportPreviewResponse:
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValidationAppError("CSV file must be UTF-8 encoded.", code="INVALID_ENCODING") from exc

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise ValidationAppError("CSV file is empty or missing headers.", code="EMPTY_CSV")

    required_headers = {"title", "authors"}
    normalized_headers = {h.strip().lower() for h in reader.fieldnames if h}
    missing = required_headers - normalized_headers
    if missing:
        raise ValidationAppError(
            f"CSV missing required column(s): {', '.join(sorted(missing))}.",
            code="MISSING_CSV_HEADERS",
        )

    existing_isbns: set[str] = set()
    for row_isbn13, row_isbn10 in db.execute(select(BookEdition.isbn13, BookEdition.isbn10)):
        if row_isbn13:
            existing_isbns.add(row_isbn13)
        if row_isbn10:
            existing_isbns.add(row_isbn10)
    existing_accessions: set[str] = set(db.scalars(select(PhysicalCopy.accession_number)))

    seen_batch_isbns: set[str] = set()
    seen_batch_accessions: set[str] = set()
    results: list[ImportRowResult] = []

    for idx, raw_row in enumerate(reader, start=2):
        row = {k.strip().lower(): (v.strip() if v else "") for k, v in raw_row.items() if k}
        errors: list[str] = []

        title = row.get("title", "")
        if not title:
            errors.append("Title is required.")

        authors = [a.strip() for a in row.get("authors", "").split(";") if a.strip()]
        if not authors:
            errors.append("At least one author is required (separate multiple with ';').")

        raw_isbn = row.get("isbn", "")
        clean_isbn: str | None = None
        if raw_isbn:
            try:
                clean_isbn = validate_isbn(raw_isbn)
                if clean_isbn in existing_isbns:
                    errors.append(f"Duplicate ISBN already in catalogue: {clean_isbn}")
                elif clean_isbn in seen_batch_isbns:
                    errors.append(f"Duplicate ISBN within CSV batch: {clean_isbn}")
                else:
                    seen_batch_isbns.add(clean_isbn)
            except ValueError as exc:
                errors.append(str(exc))

        accession = row.get("accession_number", "") or None
        if accession:
            if accession in existing_accessions:
                errors.append(f"Duplicate accession number already exists: {accession}")
            elif accession in seen_batch_accessions:
                errors.append(f"Duplicate accession number within CSV batch: {accession}")
            else:
                seen_batch_accessions.add(accession)

        year_raw = row.get("publication_year", "") or row.get("publicationyear", "")
        pub_year: int | None = None
        if year_raw:
            try:
                pub_year = int(year_raw)
                if not (1450 <= pub_year <= 2100):
                    errors.append("Publication year must be between 1450 and 2100.")
            except ValueError:
                errors.append(f"Invalid publication year: '{year_raw}'.")
        else:
            errors.append("publication_year is required.")

        results.append(
            ImportRowResult(
                row_number=idx,
                title=title,
                authors=authors,
                isbn=clean_isbn or (raw_isbn or None),
                accession_number=accession,
                publisher=row.get("publisher") or None,
                publication_year=pub_year,
                category=row.get("category") or None,
                department_code=row.get("department_code") or row.get("department") or None,
                edition_label=row.get("edition_label") or "1st Edition",
                valid=len(errors) == 0,
                errors=errors,
            )
        )

    valid_count = sum(1 for r in results if r.valid)
    return ImportPreviewResponse(
        total_rows=len(results),
        valid_count=valid_count,
        invalid_count=len(results) - valid_count,
        rows=results,
    )


def commit_csv_import(db: Session, raw_bytes: bytes, actor: User) -> ImportCommitResponse:
    preview = parse_and_validate_csv(db, raw_bytes)
    imported_books = imported_editions = imported_copies = 0
    invalid_rows: list[ImportRowResult] = []

    for row in preview.rows:
        if not row.valid:
            invalid_rows.append(row)
            continue

        dept_id: str | None = None
        if row.department_code:
            dept = db.scalar(
                select(Department).where(
                    (func.lower(Department.code) == row.department_code.lower())
                    | (func.lower(Department.name) == row.department_code.lower())
                )
            )
            if dept:
                dept_id = dept.id

        cat_id = _get_or_create_category(db, row.category).id if row.category else None
        book = Book(
            title=row.title,
            department_id=dept_id,
            category_id=cat_id,
            approval_status="pending_review",
            processing_stage="cataloging",
            created_by_id=actor.id,
        )
        db.add(book)
        db.flush()
        _sync_authors(db, book, None, row.authors)
        imported_books += 1

        isbn13, isbn10 = _split_isbn(row.isbn)
        pub_id = _get_or_create_publisher(db, row.publisher).id if row.publisher else None
        edition = BookEdition(
            book_id=book.id,
            publisher_id=pub_id,
            edition_label=row.edition_label,
            isbn13=isbn13,
            isbn10=isbn10,
            publication_year=row.publication_year or 2026,
        )
        db.add(edition)
        db.flush()
        imported_editions += 1

        if row.accession_number:
            db.add(
                PhysicalCopy(
                    edition_id=edition.id,
                    accession_number=row.accession_number,
                    status="available",
                )
            )
            imported_copies += 1

    write_audit_log(
        db,
        action="Bulk CSV import",
        category="import",
        target_type="catalogue_batch",
        detail=f"Imported {imported_books} book(s), {imported_editions} edition(s), {imported_copies} copy(ies); skipped {len(invalid_rows)}.",
        actor=actor,
    )
    db.commit()
    return ImportCommitResponse(
        imported_books=imported_books,
        imported_editions=imported_editions,
        imported_copies=imported_copies,
        skipped_rows=len(invalid_rows),
        errors=invalid_rows,
    )
