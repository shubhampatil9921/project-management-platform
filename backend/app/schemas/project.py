from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator, model_validator

from app.models import ProjectStatus
from app.schemas.user import UserOut

ProjectName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class ProjectCreate(BaseModel):
    name: ProjectName
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)] | None = None


class ProjectUpdate(BaseModel):
    name: ProjectName | None = None
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)] | None = None
    status: ProjectStatus | None = None

    @field_validator("name", "status")
    @classmethod
    def _not_null(cls, v):
        if v is None:
            raise ValueError("This field cannot be null")
        return v


class ProjectPermissions(BaseModel):
    can_update: bool
    can_delete: bool
    can_manage_members: bool
    can_create_task: bool


class ProjectOut(BaseModel):
    id: int
    name: str
    description: str | None
    status: ProjectStatus
    owner: UserOut
    member_count: int
    task_count: int
    completed_task_count: int
    permissions: ProjectPermissions
    created_at: datetime
    updated_at: datetime


class MemberAdd(BaseModel):
    user_id: int | None = None
    email: EmailStr | None = None

    @model_validator(mode="after")
    def _exactly_one(self):
        if (self.user_id is None) == (self.email is None):
            raise ValueError("Provide exactly one of 'user_id' or 'email'")
        return self


class MemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user: UserOut
    is_owner: bool
    joined_at: datetime


class ProjectListQuery(BaseModel):
    page: int = Field(1, ge=1)
    page_size: int = Field(10, ge=1, le=100)
