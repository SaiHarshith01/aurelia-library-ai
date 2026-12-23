def test_consistent_error_envelope(client):
    # 404
    r404 = client.get("/api/v1/catalogue/books/nonexistent-id")
    assert r404.status_code == 404
    assert r404.json()["error"]["code"] == "BOOK_NOT_FOUND"

    # 401
    r401 = client.get("/api/v1/auth/me")
    assert r401.status_code == 401
    assert r401.json()["error"]["code"] == "MISSING_TOKEN"

    # 422
    r422 = client.post("/api/v1/auth/register", json={"email": "not-an-email"})
    assert r422.status_code == 422
    assert r422.json()["error"]["code"] == "VALIDATION_ERROR"
    assert isinstance(r422.json()["error"]["details"], list)
