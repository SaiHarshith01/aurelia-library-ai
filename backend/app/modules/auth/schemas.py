from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=160)
    academic_id: str = Field(min_length=3, max_length=48)
    password: str = Field(min_length=8, max_length=128)
    department_id: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


class AuthUserSummary(BaseModel):
    id: str
    email: str
    full_name: str
    academic_id: str
    role: str
    department_id: str | None
    department_name: str | None
    status: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: AuthUserSummary
