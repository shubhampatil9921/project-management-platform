from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import or_, select

from app.api.deps import CurrentUser, DbSession
from app.models import User
from app.schemas.common import ApiResponse
from app.schemas.user import UserOut

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=ApiResponse[list[UserOut]])
def search_users(
    db: DbSession,
    _: CurrentUser,
    search: Annotated[str, Query(min_length=2, max_length=100, description="Matches name or email")],
    limit: Annotated[int, Query(ge=1, le=25)] = 10,
):
    """User lookup, used by the UI to pick project members / assignees."""
    term = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    users = db.scalars(
        select(User)
        .where(User.is_active.is_(True), or_(User.email.ilike(f"%{term}%", escape="\\"), User.full_name.ilike(f"%{term}%", escape="\\")))
        .order_by(User.full_name).limit(limit)
    ).all()
    return ApiResponse(data=[UserOut.model_validate(u) for u in users])
