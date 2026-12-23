from tests.conftest import auth_headers


def test_register_student_login_refresh_logout_flow(client, seeded_data):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "newstudent@test.edu",
            "full_name": "New Student",
            "academic_id": "STU-900",
            "password": "StrongPassword123!",
            "department_id": seeded_data["department"].id,
        },
    )
    assert reg.status_code == 201, reg.text
    body = reg.json()
    assert body["user"]["role"] == "student"
    access = body["access_token"]
    refresh = body["refresh_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access}"})
    assert me.status_code == 200
    assert me.json()["email"] == "newstudent@test.edu"

    # Rotate refresh token
    ref_resp = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert ref_resp.status_code == 200
    new_refresh = ref_resp.json()["refresh_token"]
    assert new_refresh != refresh

    # Reusing rotated token must fail
    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert reused.status_code == 401
    assert reused.json()["error"]["code"] == "TOKEN_REVOKED"

    # Logout revokes current refresh token
    out = client.post("/api/v1/auth/logout", json={"refresh_token": new_refresh})
    assert out.status_code == 204
    after_logout = client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
    assert after_logout.status_code == 401


def test_rbac_enforced_server_side(client, seeded_data):
    # Unauthenticated blocked
    assert client.post("/api/v1/catalogue/books", json={"title": "Test"}).status_code == 401
    assert client.get("/api/v1/users").status_code == 401

    student_hdr = auth_headers(client, "student@test.edu", "StudentPass123!")
    faculty_hdr = auth_headers(client, "faculty@test.edu", "FacultyPass123!")
    librarian_hdr = auth_headers(client, "librarian@test.edu", "LibrarianPass123!")
    admin_hdr = auth_headers(client, "admin@test.edu", "AdminPass123!")

    # Student and Faculty cannot create catalogue records or manage users
    assert client.post("/api/v1/catalogue/books", json={"title": "Nope"}, headers=student_hdr).status_code == 403
    assert client.post("/api/v1/catalogue/books", json={"title": "Nope"}, headers=faculty_hdr).status_code == 403
    assert client.get("/api/v1/users", headers=librarian_hdr).status_code == 403
    assert client.get("/api/v1/audit/logs", headers=student_hdr).status_code == 403

    # Librarian can create books & view audit logs
    created = client.post(
        "/api/v1/catalogue/books",
        json={"title": "Authorized Book", "author_names": ["A. Author"]},
        headers=librarian_hdr,
    )
    assert created.status_code == 201
    assert client.get("/api/v1/audit/logs", headers=librarian_hdr).status_code == 200

    # Admin can list users and create departments
    assert client.get("/api/v1/users", headers=admin_hdr).status_code == 200
    dept = client.post(
        "/api/v1/departments",
        json={"code": "MATH", "name": "Mathematics"},
        headers=admin_hdr,
    )
    assert dept.status_code == 201
