from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.models import ProjectStatus
from app.schemas.common import ApiResponse, Page
from app.schemas.project import MemberAdd, MemberOut, ProjectCreate, ProjectOut, ProjectUpdate
from app.services import presenters, project_service

router = APIRouter(prefix="/projects", tags=["Projects"])


def _present(db, project, user) -> ProjectOut:
    return presenters.project_out(project, user, project_service.project_stats(db, [project.id])[project.id])


@router.post("", response_model=ApiResponse[ProjectOut], status_code=status.HTTP_201_CREATED)
def create_project(data: ProjectCreate, db: DbSession, user: CurrentUser):
    project = project_service.create_project(db, user, data)
    return ApiResponse(message="Project created", data=_present(db, project, user))


@router.get("", response_model=ApiResponse[Page[ProjectOut]])
def list_projects(
    db: DbSession,
    user: CurrentUser,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
    search: Annotated[str | None, Query(max_length=100)] = None,
    status: ProjectStatus | None = None,
):
    """Lists only the projects the current user is a member of."""
    projects, total = project_service.list_projects(db, user, page=page, page_size=page_size, search=search, status=status)
    stats = project_service.project_stats(db, [p.id for p in projects])
    items = [presenters.project_out(p, user, stats[p.id]) for p in projects]
    return ApiResponse(data=Page.build(items, total, page, page_size))


@router.get("/{project_id}", response_model=ApiResponse[ProjectOut])
def get_project(project_id: int, db: DbSession, user: CurrentUser):
    return ApiResponse(data=_present(db, project_service.get_project(db, user, project_id), user))


@router.patch("/{project_id}", response_model=ApiResponse[ProjectOut])
def update_project(project_id: int, data: ProjectUpdate, db: DbSession, user: CurrentUser):
    project = project_service.update_project(db, user, project_id, data)
    return ApiResponse(message="Project updated", data=_present(db, project, user))


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int, db: DbSession, user: CurrentUser):
    project_service.delete_project(db, user, project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- members
@router.get("/{project_id}/members", response_model=ApiResponse[list[MemberOut]])
def list_members(project_id: int, db: DbSession, user: CurrentUser):
    project, members = project_service.list_members(db, user, project_id)
    return ApiResponse(data=[presenters.member_out(project, m) for m in members])


@router.post("/{project_id}/members", response_model=ApiResponse[MemberOut], status_code=status.HTTP_201_CREATED)
def add_member(project_id: int, data: MemberAdd, db: DbSession, user: CurrentUser):
    project, member = project_service.add_member(db, user, project_id, data)
    return ApiResponse(message="Member added", data=presenters.member_out(project, member))


@router.delete("/{project_id}/members/{member_user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(project_id: int, member_user_id: int, db: DbSession, user: CurrentUser):
    project_service.remove_member(db, user, project_id, member_user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
