from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.models import TaskPriority, TaskStatus
from app.schemas.common import ApiResponse, Page
from app.schemas.task import TaskCreate, TaskFilters, TaskOut, TaskUpdate
from app.services import presenters, task_service

router = APIRouter(tags=["Tasks"])


@router.post("/projects/{project_id}/tasks", response_model=ApiResponse[TaskOut], status_code=status.HTTP_201_CREATED)
def create_task(project_id: int, data: TaskCreate, db: DbSession, user: CurrentUser):
    task = task_service.create_task(db, user, project_id, data)
    return ApiResponse(message="Task created", data=presenters.task_out(task, task.project, user))


@router.get("/projects/{project_id}/tasks", response_model=ApiResponse[Page[TaskOut]])
def list_tasks(
    project_id: int,
    db: DbSession,
    user: CurrentUser,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
    search: Annotated[str | None, Query(max_length=100, description="Matches title or description")] = None,
    status: TaskStatus | None = None,
    priority: TaskPriority | None = None,
    assignee_id: int | None = None,
    sort_by: Literal["created_at", "updated_at", "due_date", "priority", "title"] = "created_at",
    order: Literal["asc", "desc"] = "desc",
):
    filters = TaskFilters(page, page_size, search, status, priority, assignee_id, sort_by, order)
    project, tasks, total = task_service.list_tasks(db, user, project_id, filters)
    items = [presenters.task_out(t, project, user) for t in tasks]
    return ApiResponse(data=Page.build(items, total, page, page_size))


@router.get("/tasks/{task_id}", response_model=ApiResponse[TaskOut])
def get_task(task_id: int, db: DbSession, user: CurrentUser):
    task, project = task_service.get_task(db, user, task_id)
    return ApiResponse(data=presenters.task_out(task, project, user))


@router.patch("/tasks/{task_id}", response_model=ApiResponse[TaskOut])
def update_task(task_id: int, data: TaskUpdate, db: DbSession, user: CurrentUser):
    task, project = task_service.update_task(db, user, task_id, data)
    return ApiResponse(message="Task updated", data=presenters.task_out(task, project, user))


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: DbSession, user: CurrentUser):
    task_service.delete_task(db, user, task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
