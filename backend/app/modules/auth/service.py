from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AuthenticationError, ConflictError, ForbiddenError, NotFoundError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    needs_rehash,
    verify_password,
)
from app.models.auth import RefreshToken, Role
from app.models.departments import Department
from app.models.users import User
from app.modules.audit.service import write_audit_log
from app.modules.auth.schemas import AuthUserSummary, RegisterRequest, TokenResponse


def _to_summary(user: User) -> AuthUserSummary:
    return AuthUserSummary(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        academic_id=user.academic_id,
        role=user.role.name if user.role else "",
        department_id=user.department_id,
        department_name=user.department.name if user.department else None,
        status=user.status,
    )


def _issue_pair(db: Session, user: User) -> TokenResponse:
    role_name = user.role.name
    access_token, expires_in = create_access_token(user.id, role_name, user.email)
    refresh_token, jti, expires_at = create_refresh_token(user.id, role_name)
    db.add(
        RefreshToken(
            jti=jti,
            user_id=user.id,
            token_hash=hash_token(refresh_token),
            expires_at=expires_at,
        )
    )
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=expires_in,
        user=_to_summary(user),
    )


def register_student(db: Session, payload: RegisterRequest) -> TokenResponse:
    """Public self-registration is strictly restricted to the 'student' role."""
    email = payload.email.lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise ConflictError("An account with this email already exists.", code="EMAIL_EXISTS")
    if db.scalar(select(User.id).where(User.academic_id == payload.academic_id.strip())):
        raise ConflictError("Academic ID is already registered.", code="ACADEMIC_ID_EXISTS")

    student_role = db.scalar(select(Role).where(Role.name == "student"))
    if student_role is None:
        raise NotFoundError("Default 'student' role is not initialized.", code="ROLE_MISSING")

    if payload.department_id:
        dept = db.get(Department, payload.department_id)
        if dept is None:
            raise NotFoundError("Department not found.", code="DEPARTMENT_NOT_FOUND")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        academic_id=payload.academic_id.strip(),
        password_hash=hash_password(payload.password),
        role_id=student_role.id,
        department_id=payload.department_id,
        status="active",
    )
    db.add(user)
    db.flush()

    user = db.scalar(
        select(User).options(joinedload(User.role), joinedload(User.department)).where(User.id == user.id)
    )
    assert user is not None
    write_audit_log(
        db,
        action="Registered account",
        category="access",
        target_type="user",
        target_id=user.id,
        detail=f"Self-registered student {user.email}",
        actor=user,
    )
    tokens = _issue_pair(db, user)
    db.commit()
    return tokens


def authenticate_user(db: Session, email: str, password: str) -> TokenResponse:
    user = db.scalar(
        select(User)
        .options(joinedload(User.role), joinedload(User.department))
        .where(User.email == email.lower())
    )
    if user is None or not verify_password(password, user.password_hash):
        raise AuthenticationError("Invalid email or password.", code="INVALID_CREDENTIALS")
    if user.status != "active":
        raise ForbiddenError(f"Account is currently {user.status}.", code="ACCOUNT_INACTIVE")

    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    user.last_login_at = datetime.now(timezone.utc)

    write_audit_log(
        db,
        action="User login",
        category="access",
        target_type="user",
        target_id=user.id,
        detail=f"Authenticated {user.email}",
        actor=user,
    )
    tokens = _issue_pair(db, user)
    db.commit()
    return tokens


def rotate_refresh_token(db: Session, raw_refresh_token: str) -> TokenResponse:
    payload = decode_token(raw_refresh_token, expected_type="refresh")
    jti = payload["jti"]
    user_id = payload["sub"]

    record = db.scalar(select(RefreshToken).where(RefreshToken.jti == jti))
    if record is None or record.token_hash != hash_token(raw_refresh_token):
        raise AuthenticationError("Refresh token not recognized.", code="INVALID_REFRESH_TOKEN")
    if record.revoked_at is not None:
        raise AuthenticationError("Refresh token has been revoked.", code="TOKEN_REVOKED")

    now = datetime.now(timezone.utc)
    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= now:
        raise AuthenticationError("Refresh token has expired.", code="TOKEN_EXPIRED")

    record.revoked_at = now

    user = db.scalar(
        select(User).options(joinedload(User.role), joinedload(User.department)).where(User.id == user_id)
    )
    if user is None or user.status != "active":
        db.commit()
        raise AuthenticationError("User account is unavailable.", code="ACCOUNT_INACTIVE")

    tokens = _issue_pair(db, user)
    db.commit()
    return tokens


def revoke_refresh_token(db: Session, raw_refresh_token: str) -> None:
    try:
        payload = decode_token(raw_refresh_token, expected_type="refresh")
    except AuthenticationError:
        return
    record = db.scalar(select(RefreshToken).where(RefreshToken.jti == payload["jti"]))
    if record and record.revoked_at is None:
        record.revoked_at = datetime.now(timezone.utc)
        db.commit()
