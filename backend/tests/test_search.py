from tests.conftest import auth_headers


def test_traditional_search_across_all_supported_fields(client, seeded_data):
    hdr = auth_headers(client, "librarian@test.edu", "LibrarianPass123!")

    created = client.post(
        "/api/v1/catalogue/books",
        json={
            "title": "Introduction to Linear Algebra",
            "department_id": seeded_data["department"].id,
            "category_name": "Textbook",
            "author_names": ["Gilbert Strang"],
            "subject_names": ["Matrix Theory", "Eigenvalues"],
            "approval_status": "approved",
            "initial_edition": {
                "edition_label": "6th Edition",
                "isbn": "9781733146678",
                "publisher_name": "Wellesley-Cambridge Press",
                "publication_year": 2023,
            },
        },
        headers=hdr,
    ).json()

    # Title, Author, ISBN, Subject, Category, Publisher
    assert client.get("/api/v1/search?q=Linear+Algebra&mode=title").json()["total"] == 1
    assert client.get("/api/v1/search?q=Strang&mode=author").json()["total"] == 1
    assert client.get("/api/v1/search?q=978-1-73314-667-8&mode=isbn").json()["total"] == 1
    assert client.get("/api/v1/search?q=Eigenvalues&mode=subject").json()["total"] == 1
    assert client.get("/api/v1/search?q=Textbook&mode=category").json()["total"] == 1
    assert client.get("/api/v1/search?q=Wellesley&mode=publisher").json()["total"] == 1

    # available_only excludes book with 0 copies
    assert client.get("/api/v1/search?q=Linear&available_only=true").json()["total"] == 0

    # Add copy -> available_only includes it
    ed_id = created["editions"][0]["id"]
    client.post(
        "/api/v1/inventory/copies",
        json={"edition_id": ed_id, "accession_number": "ACC-SRCH-1"},
        headers=hdr,
    )
    assert client.get("/api/v1/search?q=Linear&available_only=true").json()["total"] == 1
