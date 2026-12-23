from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.models.departments import Department
from app.models.users import User
from app.modules.audit.service import write_audit_log
from app.modules.departments.schemas import DepartmentCreate, DepartmentOut, DepartmentUpdate

router = APIRouter(prefix="/departments", tags=["Departments"])


@router.get("", response_model=list[DepartmentOut])
def list_departments(db: Session = Depends(get_db)) -> list[DepartmentOut]:
    depts = db.scalars(select(Department).order_by(Department.name)).all()
    return [DepartmentOut.model_validate(d) for d in depts]


@router.post("", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreate,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> DepartmentOut:
    code = payload.code.strip().upper()
    name = payload.name.strip()
    if db.scalar(select(Department.id).where((Department.code == code) | (Department.name == name))):
        raise ConflictError("Department code or name already exists.", code="DEPARTMENT_EXISTS")
    dept = Department(
        code=code,
        name=name,
        faculty_name=payload.faculty_name.strip(),
        liaison_name=payload.liaison_name.strip(),
        building=payload.building.strip(),
        status=payload.status,
    )
    db.add(dept)
    db.flush()
    write_audit_log(
        db,
        action="Created department",
        category="system",
        target_type="department",
        target_id=dept.id,
        detail=f"{code} - {name}",
        actor=actor,
    )
    db.commit()
    db.refresh(dept)
    return DepartmentOut.model_validate(dept)


@router.patch("/{department_id}", response_model=DepartmentOut)
def update_department(
    department_id: str,
    payload: DepartmentUpdate,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> DepartmentOut:
    dept = db.get(Department, department_id)
    if dept is None:
        raise NotFoundError("Department not found.", code="DEPARTMENT_NOT_FOUND")
    if payload.name is not None:
        existing = db.scalar(
            select(Department.id).where(Department.name == payload.name.strip(), Department.id != department_id)
        )
        if existing:
            raise ConflictError("Department name already exists.", code="DEPARTMENT_EXISTS")
        dept.name = payload.name.strip()
    for field in ("faculty_name", "liaison_name", "building", "status"):
        val = getattr(payload, field)
        if val is not None:
            setattr(dept, field, val)
    write_audit_log(
        db,
        action="Updated department",
        category="system",
        target_type="department",
        target_id=dept.id,
        detail=f"Updated {dept.code}",
        actor=actor,
    )
    db.commit()
    db.refresh(dept)
    return DepartmentOut.model_validate(dept)
