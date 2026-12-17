"""Build API response models from ORM objects. Permission flags come from the same
PBAC engine that enforces access, so the UI can hide actions the user can't perform."""
from app.authz import is_allowed
from app.authz.resources import project_resource, task_resource
from app.models import Project, ProjectMember, Task, User
from app.schemas.project import MemberOut, ProjectOut, ProjectPermissions
from app.schemas.task import TaskOut, TaskPermissions
from app.schemas.user import UserOut


def project_out(project: Project, user: User, stats: dict[str, int]) -> ProjectOut:
    res = project_resource(project)
    return ProjectOut(
        id=project.id, name=project.name, description=project.description, status=project.status,
        owner=UserOut.model_validate(project.owner),
        member_count=len(project.members), task_count=stats["total"], completed_task_count=stats["completed"],
        permissions=ProjectPermissions(
            can_update=is_allowed(user, "project:update", res),
            can_delete=is_allowed(user, "project:delete", res),
            can_manage_members=is_allowed(user, "project:manage_members", res),
            can_create_task=is_allowed(user, "task:create", res),
        ),
        created_at=project.created_at, updated_at=project.updated_at,
    )


def member_out(project: Project, member: ProjectMember) -> MemberOut:
    return MemberOut(user=UserOut.model_validate(member.user), is_owner=member.user_id == project.owner_id, joined_at=member.joined_at)


def task_out(task: Task, project: Project, user: User) -> TaskOut:
    res = task_resource(task, project)
    return TaskOut(
        id=task.id, project_id=task.project_id, title=task.title, description=task.description,
        status=task.status, priority=task.priority, due_date=task.due_date,
        creator=UserOut.model_validate(task.creator),
        assignee=UserOut.model_validate(task.assignee) if task.assignee else None,
        completed_at=task.completed_at,
        permissions=TaskPermissions(can_update=is_allowed(user, "task:update", res), can_delete=is_allowed(user, "task:delete", res)),
        created_at=task.created_at, updated_at=task.updated_at,
    )
