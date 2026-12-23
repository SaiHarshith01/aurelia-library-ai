from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class RoleOut(BaseModel):
    id: str
    name: str
    description: str


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=160)
    academic_id: str = Field(min_length=3, max_length=48)
    password: str = Field(min_length=8, max_length=128)
    role: Literal["student", "faculty", "librarian", "admin"] = "student"
    department_id: str | None = None
    status: Literal["active", "invited", "suspended"] = "active"


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    role: Literal["student", "faculty", "librarian", "admin"] | None = None
    department_id: str | None = None
    status: Literal["active", "invited", "suspended"] | None = None


class UserOut(BaseModel):
    id: str
    academic_id: str
    email: str
    full_name: str
    role: str
    department_id: str | None
    department_name: str | None
    status: str
    last_login_at: datetime | None
    created_at: datetime


class UserListResponse(BaseModel):
    items: list[UserOut]
    total: int
    page: int
    page_size: int
