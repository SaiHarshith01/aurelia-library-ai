"""
Idempotent bootstrap script.
Seeds ONLY the 4 required RBAC roles and an optional bootstrap administrator
from environment variables (BOOTSTRAP_ADMIN_EMAIL / BOOTSTRAP_ADMIN_PASSWORD).

Does NOT insert fabricated production catalogue records.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_session_factory
from app.core.security import hash_password
from app.models.auth import Role
from app.models.users import User

DEFAULT_ROLES: list[tuple[str, str]] = [
    ("student", "University student with discovery, search, reservation, and own-borrowing access."),
    ("faculty", "Faculty member with extended loan terms and academic discovery access."),
    ("librarian", "Library staff managing catalogue records, CSV imports, inventory, and circulation."),
    ("admin", "System administrator managing users, roles, departments, policy, and audit reports."),
]


def seed_roles(db: Session) -> dict[str, Role]:
    result: dict[str, Role] = {}
    for name, description in DEFAULT_ROLES:
        role = db.scalar(select(Role).where(Role.name == name))
        if role is None:
            role = Role(name=name, description=description)
            db.add(role)
            db.flush()
        result[name] = role
    db.commit()
    return result


def seed_bootstrap_admin(db: Session, roles: dict[str, Role]) -> None:
    settings = get_settings()
    email = settings.bootstrap_admin_email.strip().lower()
    password = settings.bootstrap_admin_password
    if not email or not password:
        print("Skipping bootstrap admin (BOOTSTRAP_ADMIN_EMAIL / BOOTSTRAP_ADMIN_PASSWORD not set).")
        return

    if db.scalar(select(User.id).where(User.email == email)):
        print(f"Bootstrap admin '{email}' already exists.")
        return

    admin = User(
        academic_id="ADM-BOOTSTRAP-001",
        email=email,
        full_name=settings.bootstrap_admin_name.strip() or "System Administrator",
        password_hash=hash_password(password),
        role_id=roles["admin"].id,
        status="active",
    )
    db.add(admin)
    db.commit()
    print(f"Created bootstrap admin '{email}'.")


def main() -> None:
    session_factory = get_session_factory()
    with session_factory() as db:
        roles = seed_roles(db)
        print(f"Ensured roles: {', '.join(sorted(roles.keys()))}")
        seed_bootstrap_admin(db, roles)


if __name__ == "__main__":
    main()
