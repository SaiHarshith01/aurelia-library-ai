from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import hash_password
from app.models.auth import Role
from app.models.departments import Department
from app.models.users import User
from app.modules.audit.service import write_audit_log
from app.modules.users.schemas import UserCreate, UserOut, UserUpdate


def to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        academic_id=user.academic_id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.name if user.role else "",
        department_id=user.department_id,
        department_name=user.department.name if user.department else None,
        status=user.status,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
    )


def list_roles(db: Session) -> list[Role]:
    return list(db.scalars(select(Role).order_by(Role.name)))


def list_users(
    db: Session,
    *,
    role: str | None = None,
    status: str | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 25,
) -> tuple[list[User], int]:
    stmt = select(User).options(joinedload(User.role), joinedload(User.department))
    count_stmt = select(func.count(User.id))

    if role:
        role_row = db.scalar(select(Role).where(Role.name == role.lower()))
        if not role_row:
            return [], 0
        stmt = stmt.where(User.role_id == role_row.id)
        count_stmt = count_stmt.where(User.role_id == role_row.id)
    if status:
        stmt = stmt.where(User.status == status)
        count_stmt = count_stmt.where(User.status == status)
    if search:
        pattern = f"%{search.strip()}%"
        cond = (
            User.full_name.ilike(pattern)
            | User.email.ilike(pattern)
            | User.academic_id.ilike(pattern)
        )
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    total = db.scalar(count_stmt) or 0
    items = list(
        db.scalars(
            stmt.order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return items, total


def create_user(db: Session, payload: UserCreate, actor: User) -> User:
    email = payload.email.lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise ConflictError("Email is already registered.", code="EMAIL_EXISTS")
    if db.scalar(select(User.id).where(User.academic_id == payload.academic_id.strip())):
        raise ConflictError("Academic ID already exists.", code="ACADEMIC_ID_EXISTS")

    role_row = db.scalar(select(Role).where(Role.name == payload.role))
    if role_row is None:
        raise NotFoundError(f"Role '{payload.role}' not found.", code="ROLE_NOT_FOUND")
    if payload.department_id and db.get(Department, payload.department_id) is None:
        raise NotFoundError("Department not found.", code="DEPARTMENT_NOT_FOUND")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        academic_id=payload.academic_id.strip(),
        password_hash=hash_password(payload.password),
        role_id=role_row.id,
        department_id=payload.department_id,
        status=payload.status,
    )
    db.add(user)
    db.flush()

    write_audit_log(
        db,
        action="Provisioned user",
        category="access",
        target_type="user",
        target_id=user.id,
        detail=f"{user.email} assigned role '{payload.role}'",
        actor=actor,
    )
    db.commit()
    return db.scalar(
        select(User).options(joinedload(User.role), joinedload(User.department)).where(User.id == user.id)
    )  # type: ignore[return-value]


def update_user(db: Session, user_id: str, payload: UserUpdate, actor: User) -> User:
    user = db.scalar(
        select(User).options(joinedload(User.role), joinedload(User.department)).where(User.id == user_id)
    )
    if user is None:
        raise NotFoundError("User not found.", code="USER_NOT_FOUND")

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.role is not None:
        role_row = db.scalar(select(Role).where(Role.name == payload.role))
        if role_row is None:
            raise NotFoundError(f"Role '{payload.role}' not found.", code="ROLE_NOT_FOUND")
        user.role_id = role_row.id
    if payload.department_id is not None:
        if payload.department_id and db.get(Department, payload.department_id) is None:
            raise NotFoundError("Department not found.", code="DEPARTMENT_NOT_FOUND")
        user.department_id = payload.department_id or None
    if payload.status is not None:
        user.status = payload.status

    write_audit_log(
        db,
        action="Updated user",
        category="access",
        target_type="user",
        target_id=user.id,
        detail=f"Updated {user.email}",
        actor=actor,
    )
    db.commit()
    return db.scalar(
        select(User).options(joinedload(User.role), joinedload(User.department)).where(User.id == user.id)
    )  # type: ignore[return-value]
