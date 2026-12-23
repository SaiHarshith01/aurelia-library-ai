from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.users import User
from app.modules.users.schemas import RoleOut, UserCreate, UserListResponse, UserOut, UserUpdate
from app.modules.users.service import create_user, list_roles, list_users, to_user_out, update_user

router = APIRouter(tags=["Users & Roles"])


@router.get(
    "/roles",
    response_model=list[RoleOut],
    dependencies=[Depends(require_roles("admin", "librarian"))],
)
def get_roles(db: Session = Depends(get_db)) -> list[RoleOut]:
    return [RoleOut(id=r.id, name=r.name, description=r.description) for r in list_roles(db)]


@router.get(
    "/users",
    response_model=UserListResponse,
    dependencies=[Depends(require_roles("admin"))],
)
def get_users(
    role: str | None = Query(default=None),
    user_status: str | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
) -> UserListResponse:
    items, total = list_users(db, role=role, status=user_status, search=q, page=page, page_size=page_size)
    return UserListResponse(
        items=[to_user_out(u) for u in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def post_user(
    payload: UserCreate,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> UserOut:
    return to_user_out(create_user(db, payload, actor))


@router.patch("/users/{user_id}", response_model=UserOut)
def patch_user(
    user_id: str,
    payload: UserUpdate,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> UserOut:
    return to_user_out(update_user(db, user_id, payload, actor))
