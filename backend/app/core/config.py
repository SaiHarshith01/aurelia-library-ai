from functools import lru_cache
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded exclusively from environment / .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_env: Literal["development", "testing", "production"] = "development"
    app_name: str = "Smart Library Book Finder AI API"
    api_v1_prefix: str = "/api/v1"
    debug: bool = False

    # Default targets local PostgreSQL from docker-compose.yml. Override via .env.
    database_url: str = (
        "postgresql+psycopg2://library_user:library_dev_password@localhost:5432/smart_library"
    )

    # Must be provided via environment in production; no real secret committed.
    jwt_secret_key: str = ""
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7
    refresh_cookie_name: str = "library_refresh_token"
    refresh_cookie_secure: bool = False
    refresh_cookie_samesite: Literal["lax", "strict", "none"] = "lax"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    default_student_loan_days: int = 14
    default_faculty_loan_days: int = 42
    max_renewals: int = 3
    hold_expiry_hours: int = 48

    bootstrap_admin_email: str = ""
    bootstrap_admin_password: str = ""
    bootstrap_admin_name: str = "System Administrator"

    @field_validator("api_v1_prefix")
    @classmethod
    def ensure_leading_slash(cls, v: str) -> str:
        return v if v.startswith("/") else f"/{v}"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @model_validator(mode="after")
    def validate_secret_key(self) -> "Settings":
        weak_markers = ("", "CHANGE_ME", "secret", "default")
        is_weak = not self.jwt_secret_key or any(
            marker.lower() in self.jwt_secret_key.lower() for marker in weak_markers
        ) or len(self.jwt_secret_key) < 32
        if self.app_env == "production" and is_weak:
            raise ValueError(
                "JWT_SECRET_KEY must be set to a cryptographically strong value (>= 32 chars) in production."
            )
        if not self.jwt_secret_key:
            raise ValueError(
                "JWT_SECRET_KEY environment variable is required. See backend/.env.example."
            )
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
