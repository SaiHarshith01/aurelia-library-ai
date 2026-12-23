from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.audit import AuditLog
from app.models.users import User


def write_audit_log(
    db: Session,
    *,
    action: str,
    category: str,
    target_type: str = "",
    target_id: str | None = None,
    detail: str = "",
    actor: User | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        actor_email=actor.email if actor else "system",
        actor_role=actor.role.name if (actor and actor.role) else "system",
        action=action,
        category=category,
        target_type=target_type,
        target_id=target_id,
        detail=detail,
    )
    db.add(entry)
    return entry


def list_audit_logs(
    db: Session,
    *,
    category: str | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 25,
) -> tuple[list[AuditLog], int]:
    stmt = select(AuditLog)
    count_stmt = select(func.count(AuditLog.id))

    if category:
        stmt = stmt.where(AuditLog.category == category)
        count_stmt = count_stmt.where(AuditLog.category == category)
    if search:
        pattern = f"%{search.strip()}%"
        cond = (
            AuditLog.actor_email.ilike(pattern)
            | AuditLog.action.ilike(pattern)
            | AuditLog.detail.ilike(pattern)
            | AuditLog.target_type.ilike(pattern)
        )
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    total = db.scalar(count_stmt) or 0
    items = list(
        db.scalars(
            stmt.order_by(AuditLog.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return items, total
