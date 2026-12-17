from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints, field_validator

from app.models import TaskPriority, TaskStatus
from app.schemas.user import UserOut

TaskTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
TaskText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=10000)]


class TaskCreate(BaseModel):
    title: TaskTitle
    description: TaskText | None = None
    assignee_id: int | None = None
    priority: TaskPriority = TaskPriority.MEDIUM
    status: TaskStatus = TaskStatus.TODO
    due_date: date | None = None


class TaskUpdate(BaseModel):
    """Partial update. Only fields present in the payload are applied, so an
    explicit `"assignee_id": null` un-assigns the task."""

    title: TaskTitle | None = None
    description: TaskText | None = None
    assignee_id: int | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    due_date: date | None = None

    @field_validator("title", "priority", "status")
    @classmethod
    def _not_null(cls, v):
        if v is None:
            raise ValueError("This field cannot be null")
        return v


class TaskPermissions(BaseModel):
    can_update: bool
    can_delete: bool


class TaskOut(BaseModel):
    id: int
    project_id: int
    title: str
    description: str | None
    status: TaskStatus
    priority: TaskPriority
    due_date: date | None
    creator: UserOut
    assignee: UserOut | None
    completed_at: datetime | None
    permissions: TaskPermissions
    created_at: datetime
    updated_at: datetime


@dataclass
class TaskFilters:
    page: int = 1
    page_size: int = 10
    search: str | None = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    assignee_id: int | None = None
    sort_by: Literal["created_at", "updated_at", "due_date", "priority", "title"] = "created_at"
    order: Literal["asc", "desc"] = "desc"
