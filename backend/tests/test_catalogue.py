import io

from tests.conftest import auth_headers


def test_catalogue_crud_isbn_validation_and_duplicates(client, seeded_data):
    hdr = auth_headers(client, "librarian@test.edu", "LibrarianPass123!")

    # Invalid ISBN rejected (422)
    bad = client.post(
        "/api/v1/catalogue/books",
        json={
            "title": "Bad ISBN Book",
            "initial_edition": {"isbn": "9780078022150", "publication_year": 2020},
        },
        headers=hdr,
    )
    assert bad.status_code == 422
    assert bad.json()["error"]["code"] == "VALIDATION_ERROR"

    # Valid book + edition creation
    create_resp = client.post(
        "/api/v1/catalogue/books",
        json={
            "title": "Database System Concepts",
            "subtitle": "Foundations of Relational Design",
            "department_id": seeded_data["department"].id,
            "category_name": "Textbook",
            "author_names": ["Abraham Silberschatz", "Henry F. Korth"],
            "subject_names": ["Database Management", "Indexing"],
            "approval_status": "approved",
            "initial_edition": {
                "edition_label": "7th Edition",
                "isbn": "978-0-07-802215-9",
                "publisher_name": "McGraw-Hill",
                "publication_year": 2020,
                "pages": 1376,
            },
        },
        headers=hdr,
    )
    assert create_resp.status_code == 201, create_resp.text
    book = create_resp.json()
    assert book["editions"][0]["isbn13"] == "9780078022159"
    assert book["availability"]["total_copies"] == 0
    assert book["availability"]["is_available"] is False

    # Duplicate ISBN rejected (409)
    dup = client.post(
        f"/api/v1/catalogue/books/{book['id']}/editions",
        json={"edition_label": "Duplicate", "isbn": "9780078022159", "publication_year": 2021},
        headers=hdr,
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "DUPLICATE_ISBN"

    # Update book
    upd = client.patch(
        f"/api/v1/catalogue/books/{book['id']}",
        json={"call_number": "QA76.9.D3 S5637"},
        headers=hdr,
    )
    assert upd.status_code == 200
    assert upd.json()["call_number"] == "QA76.9.D3 S5637"


def test_csv_import_preview_and_commit_handles_duplicates(client, seeded_data):
    hdr = auth_headers(client, "librarian@test.edu", "LibrarianPass123!")

    csv_content = (
        "title,authors,isbn,publisher,publication_year,department_code,category,edition_label,accession_number\n"
        "Operating Systems Principles,Remzi Arpaci-Dusseau; Andrea Arpaci-Dusseau,9781985086593,Arpaci-Dusseau Books,2018,CS,Textbook,1st Edition,ACC-1001\n"
        "Invalid Checksum Book,Author Two,12345,Test Press,2022,CS,Monograph,1st Edition,ACC-1002\n"
        "Duplicate Accession Row,Author Three,9780262046305,MIT Press,2022,CS,Reference,4th Edition,ACC-1001\n"
    ).encode("utf-8")

    preview = client.post(
        "/api/v1/catalogue/import/preview",
        files={"file": ("batch.csv", io.BytesIO(csv_content), "text/csv")},
        headers=hdr,
    )
    assert preview.status_code == 200, preview.text
    p_data = preview.json()
    assert p_data["total_rows"] == 3
    assert p_data["valid_count"] == 1
    assert p_data["invalid_count"] == 2

    commit = client.post(
        "/api/v1/catalogue/import/commit",
        files={"file": ("batch.csv", io.BytesIO(csv_content), "text/csv")},
        headers=hdr,
    )
    assert commit.status_code == 200, commit.text
    c_data = commit.json()
    assert c_data["imported_books"] == 1
    assert c_data["imported_editions"] == 1
    assert c_data["imported_copies"] == 1
    assert c_data["skipped_rows"] == 2
