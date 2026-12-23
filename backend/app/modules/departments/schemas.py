from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DepartmentCreate(BaseModel):
    code: str = Field(min_length=2, max_length=24)
    name: str = Field(min_length=2, max_length=120)
    faculty_name: str = ""
    liaison_name: str = ""
    building: str = ""
    status: Literal["active", "review", "inactive"] = "active"


class DepartmentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    faculty_name: str | None = None
    liaison_name: str | None = None
    building: str | None = None
    status: Literal["active", "review", "inactive"] | None = None


class DepartmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    code: str
    name: str
    faculty_name: str
    liaison_name: str
    building: str
    status: str
    created_at: datetime
