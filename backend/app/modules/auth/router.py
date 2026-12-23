from fastapi import APIRouter, Cookie, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.exceptions import AuthenticationError
from app.models.users import User
from app.modules.auth.schemas import (
    AuthUserSummary,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.modules.auth.service import (
    _to_summary,
    authenticate_user,
    register_student,
    revoke_refresh_token,
    rotate_refresh_token,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=refresh_token,
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
        max_age=settings.refresh_token_expire_days * 86400,
        path=f"{settings.api_v1_prefix}/auth",
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, response: Response, db: Session = Depends(get_db)) -> TokenResponse:
    tokens = register_student(db, payload)
    _set_refresh_cookie(response, tokens.refresh_token)
    return tokens


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)) -> TokenResponse:
    tokens = authenticate_user(db, payload.email, payload.password)
    _set_refresh_cookie(response, tokens.refresh_token)
    return tokens


@router.post("/refresh", response_model=TokenResponse)
def refresh(
    payload: RefreshRequest | None = None,
    response: Response = None,  # type: ignore[assignment]
    refresh_cookie: str | None = Cookie(default=None, alias="library_refresh_token"),
    db: Session = Depends(get_db),
) -> TokenResponse:
    raw = (payload.refresh_token if payload and payload.refresh_token else None) or refresh_cookie
    if not raw:
        raise AuthenticationError("Refresh token is required.", code="MISSING_REFRESH_TOKEN")
    tokens = rotate_refresh_token(db, raw)
    if response is not None:
        _set_refresh_cookie(response, tokens.refresh_token)
    return tokens


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    payload: RefreshRequest | None = None,
    response: Response = None,  # type: ignore[assignment]
    refresh_cookie: str | None = Cookie(default=None, alias="library_refresh_token"),
    db: Session = Depends(get_db),
) -> None:
    raw = (payload.refresh_token if payload and payload.refresh_token else None) or refresh_cookie
    if raw:
        revoke_refresh_token(db, raw)
    settings = get_settings()
    if response is not None:
        response.delete_cookie(key=settings.refresh_cookie_name, path=f"{settings.api_v1_prefix}/auth")


@router.get("/me", response_model=AuthUserSummary)
def get_me(current_user: User = Depends(get_current_user)) -> AuthUserSummary:
    return _to_summary(current_user)
