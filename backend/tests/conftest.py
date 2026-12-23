import os
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

# Set deterministic test env vars BEFORE importing app settings
os.environ.setdefault("APP_ENV", "testing")
os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-with-sufficient-length-1234567890")

from app.core.database import Base, get_db  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import create_app  # noqa: E402
import app.models  # noqa: F401, E402
from app.models.auth import Role  # noqa: E402
from app.models.departments import Department  # noqa: E402
from app.models.users import User  # noqa: E402
from app.seed import DEFAULT_ROLES  # noqa: E402


@pytest.fixture()
def db_path(tmp_path: Path) -> Path:
    return tmp_path / "test_library.db"


@pytest.fixture()
def test_engine(db_path: Path):
    url = f"sqlite:///{db_path.as_posix()}"
    engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 15})

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(conn, _rec):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA busy_timeout=15000")
        cur.close()

    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def session_factory(test_engine):
    return sessionmaker(bind=test_engine, autocommit=False, autoflush=False, expire_on_commit=False)


@pytest.fixture()
def db_session(session_factory) -> Generator[Session, None, None]:
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def seeded_data(db_session: Session):
    roles: dict[str, Role] = {}
    for name, desc in DEFAULT_ROLES:
        r = Role(name=name, description=desc)
        db_session.add(r)
        roles[name] = r
    dept = Department(code="CS", name="Computer Science", faculty_name="Engineering", building="Turing Hall")
    db_session.add(dept)
    db_session.flush()

    users: dict[str, User] = {}
    fixtures = [
        ("student", "student@test.edu", "STU-001", "Test Student", "StudentPass123!"),
        ("faculty", "faculty@test.edu", "FAC-001", "Test Faculty", "FacultyPass123!"),
        ("librarian", "librarian@test.edu", "LIB-001", "Test Librarian", "LibrarianPass123!"),
        ("admin", "admin@test.edu", "ADM-001", "Test Admin", "AdminPass123!"),
    ]
    for role_name, email, acad_id, full_name, password in fixtures:
        u = User(
            academic_id=acad_id,
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            role_id=roles[role_name].id,
            department_id=dept.id,
            status="active",
        )
        db_session.add(u)
        users[role_name] = u
    db_session.commit()
    return {"roles": roles, "department": dept, "users": users}


@pytest.fixture()
def client(session_factory, seeded_data) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        yield tc


def auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
