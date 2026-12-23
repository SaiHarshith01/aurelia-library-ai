from collections.abc import Callable

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.exceptions import AuthenticationError, ForbiddenError
from app.core.security import decode_token
from app.models.users import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise AuthenticationError("Bearer access token is required.", code="MISSING_TOKEN")

    payload = decode_token(credentials.credentials, expected_type="access")
    user_id = payload.get("sub")
    if not user_id:
        raise AuthenticationError("Token subject is missing.", code="INVALID_TOKEN")

    user = db.scalar(
        select(User).options(joinedload(User.role), joinedload(User.department)).where(User.id == user_id)
    )
    if user is None:
        raise AuthenticationError("User account not found.", code="USER_NOT_FOUND")
    if user.status != "active":
        raise ForbiddenError(f"Account is currently {user.status}.", code="ACCOUNT_INACTIVE")
    return user


def require_roles(*allowed_roles: str) -> Callable[[User], User]:
    allowed = {role.lower() for role in allowed_roles}

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        role_name = current_user.role.name.lower() if current_user.role else ""
        if role_name not in allowed:
            raise ForbiddenError(
                f"Role '{role_name}' is not authorized for this action.",
                code="ROLE_FORBIDDEN",
            )
        return current_user

    return _checker
