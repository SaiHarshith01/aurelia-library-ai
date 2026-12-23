from concurrent.futures import ThreadPoolExecutor

from app.core.exceptions import ConflictError
from app.modules.borrowings.schemas import IssueCopyRequest
from app.modules.borrowings.service import issue_copy
from tests.conftest import auth_headers


def _setup_book_edition_copy(client, hdr, dept_id: str, accession: str = "ACC-2001"):
    book = client.post(
        "/api/v1/catalogue/books",
        json={
            "title": "Concurrency Reference",
            "department_id": dept_id,
            "approval_status": "approved",
            "initial_edition": {
                "edition_label": "1st Edition",
                "isbn": "9781449373320",
                "publisher_name": "O'Reilly Media",
                "publication_year": 2017,
            },
        },
        headers=hdr,
    ).json()
    edition_id = book["editions"][0]["id"]

    loc = client.post(
        "/api/v1/inventory/locations",
        json={"campus_branch": "Main Library", "floor": "2", "section": "Systems", "shelf_code": "ML-2A-01"},
        headers=hdr,
    ).json()

    copy = client.post(
        "/api/v1/inventory/copies",
        json={
            "edition_id": edition_id,
            "location_id": loc["id"],
            "accession_number": accession,
            "barcode": f"BC-{accession}",
        },
        headers=hdr,
    ).json()
    return book, edition_id, loc, copy


def test_inventory_availability_issue_return_and_duplicate_accession(client, seeded_data):
    lib_hdr = auth_headers(client, "librarian@test.edu", "LibrarianPass123!")
    book, edition_id, loc, copy = _setup_book_edition_copy(client, lib_hdr, seeded_data["department"].id)

    # Duplicate accession number blocked
    dup = client.post(
        "/api/v1/inventory/copies",
        json={"edition_id": edition_id, "accession_number": "ACC-2001"},
        headers=lib_hdr,
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "DUPLICATE_ACCESSION_NUMBER"

    # Derived availability initially 1 available
    avail = client.get(f"/api/v1/inventory/books/{book['id']}/availability").json()
    assert avail["total_copies"] == 1
    assert avail["available_copies"] == 1
    assert avail["is_available"] is True

    # Issue copy
    issue = client.post(
        "/api/v1/borrowings/issue",
        json={"copy_id": copy["id"], "borrower_id": seeded_data["users"]["student"].id},
        headers=lib_hdr,
    )
    assert issue.status_code == 201, issue.text
    borrowing_id = issue.json()["id"]

    # Availability updated automatically from physical copy state
    avail_after = client.get(f"/api/v1/inventory/books/{book['id']}/availability").json()
    assert avail_after["available_copies"] == 0
    assert avail_after["checked_out_copies"] == 1
    assert avail_after["is_available"] is False

    # Return copy
    ret = client.post(f"/api/v1/borrowings/{borrowing_id}/return", json={"notes": "Good condition"}, headers=lib_hdr)
    assert ret.status_code == 200
    assert ret.json()["status"] == "returned"

    avail_returned = client.get(f"/api/v1/inventory/books/{book['id']}/availability").json()
    assert avail_returned["available_copies"] == 1
    assert avail_returned["is_available"] is True


def test_concurrent_issuance_allows_only_one_winner(client, session_factory, seeded_data):
    lib_hdr = auth_headers(client, "librarian@test.edu", "LibrarianPass123!")
    _, _, _, copy = _setup_book_edition_copy(client, lib_hdr, seeded_data["department"].id, accession="ACC-RACE-1")

    borrower_id = seeded_data["users"]["student"].id
    librarian_id = seeded_data["users"]["librarian"].id

    def attempt_issue(_idx: int) -> str:
        from app.models.users import User
        from sqlalchemy import select
        from sqlalchemy.orm import joinedload

        with session_factory() as db:
            actor = db.scalar(select(User).options(joinedload(User.role)).where(User.id == librarian_id))
            try:
                issue_copy(db, IssueCopyRequest(copy_id=copy["id"], borrower_id=borrower_id), actor)
                return "success"
            except ConflictError:
                return "conflict"

    with ThreadPoolExecutor(max_workers=6) as pool:
        outcomes = list(pool.map(attempt_issue, range(6)))

    assert outcomes.count("success") == 1
    assert outcomes.count("conflict") == 5


def test_reservation_lifecycle_reserves_and_releases_copy(client, seeded_data):
    lib_hdr = auth_headers(client, "librarian@test.edu", "LibrarianPass123!")
    stu_hdr = auth_headers(client, "student@test.edu", "StudentPass123!")
    book, _, loc, copy = _setup_book_edition_copy(client, lib_hdr, seeded_data["department"].id, accession="ACC-RES-1")

    res = client.post(
        "/api/v1/reservations",
        json={"book_id": book["id"], "pickup_location_id": loc["id"]},
        headers=stu_hdr,
    )
    assert res.status_code == 201
    res_id = res.json()["id"]

    # Duplicate active hold blocked
    dup = client.post("/api/v1/reservations", json={"book_id": book["id"]}, headers=stu_hdr)
    assert dup.status_code == 409

    # Librarian marks ready with copy assigned -> copy status becomes reserved
    ready = client.patch(
        f"/api/v1/reservations/{res_id}",
        json={"status": "ready", "assigned_copy_id": copy["id"]},
        headers=lib_hdr,
    )
    assert ready.status_code == 200
    assert client.get(f"/api/v1/inventory/books/{book['id']}/availability").json()["reserved_copies"] == 1

    # Student cancels own hold -> copy released back to available
    cancelled = client.patch(
        f"/api/v1/reservations/{res_id}",
        json={"status": "cancelled"},
        headers=stu_hdr,
    )
    assert cancelled.status_code == 200
    assert client.get(f"/api/v1/inventory/books/{book['id']}/availability").json()["available_copies"] == 1
