import logging

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.authz import authorize
from app.authz.resources import project_resource, task_resource
from app.core.exceptions import BusinessRuleError, NotFoundError
from app.core.time import utcnow
from app.models import Project, Task, TaskPriority, TaskStatus, User
from app.schemas.task import TaskCreate, TaskFilters, TaskUpdate
from app.services.project_service import get_project_or_404

logger = logging.getLogger(__name__)


def _get_task_or_404(db: Session, task_id: int) -> Task:
    task = db.get(Task, task_id)
    if task is None:
        raise NotFoundError("Task not found", code="task_not_found")
    return task


def _ensure_assignee_is_member(project: Project, assignee_id: int | None) -> None:
    # Data-integrity rule (not an authorization rule): you can only assign work to project members.
    if assignee_id is not None and assignee_id not in project.member_ids:
        raise BusinessRuleError(
            "Assignee must be a member of the project", code="assignee_not_member", details={"assignee_id": assignee_id}
        )


def create_task(db: Session, user: User, project_id: int, data: TaskCreate) -> Task:
    project = get_project_or_404(db, project_id)
    authorize(user, "task:create", project_resource(project))
    _ensure_assignee_is_member(project, data.assignee_id)

    task = Task(
        project_id=project.id, title=data.title, description=data.description, priority=data.priority,
        status=data.status, due_date=data.due_date, assignee_id=data.assignee_id, creator_id=user.id,
    )
    if data.status == TaskStatus.COMPLETED:
        authorize(user, "task:complete", task_resource(task, project))
        task.completed_at = utcnow()
    db.add(task)
    db.commit()
    db.refresh(task)
    logger.info("Task %s created in project %s by user %s", task.id, project.id, user.id)
    return task


def get_task(db: Session, user: User, task_id: int) -> tuple[Task, Project]:
    task = _get_task_or_404(db, task_id)
    project = task.project
    authorize(user, "task:view", task_resource(task, project))
    return task, project


def list_tasks(db: Session, user: User, project_id: int, f: TaskFilters) -> tuple[Project, list[Task], int]:
    project = get_project_or_404(db, project_id)
    authorize(user, "project:view", project_resource(project))

    conds = [Task.project_id == project.id]
    if f.search:
        term = f.search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        conds.append(Task.title.ilike(f"%{term}%", escape="\\") | Task.description.ilike(f"%{term}%", escape="\\"))
    if f.status:
        conds.append(Task.status == f.status)
    if f.priority:
        conds.append(Task.priority == f.priority)
    if f.assignee_id is not None:
        conds.append(Task.assignee_id == f.assignee_id)

    priority_rank = case(
        (Task.priority == TaskPriority.HIGH, 3), (Task.priority == TaskPriority.MEDIUM, 2), else_=1
    )
    if f.sort_by == "due_date":  # portable "NULLs last" (MySQL has no NULLS LAST)
        primary = [Task.due_date.is_(None), Task.due_date.asc() if f.order == "asc" else Task.due_date.desc()]
    else:
        column = priority_rank if f.sort_by == "priority" else getattr(Task, f.sort_by)
        primary = [column.asc() if f.order == "asc" else column.desc()]

    total = db.scalar(select(func.count(Task.id)).where(*conds)) or 0
    tasks = db.scalars(
        select(Task).where(*conds).order_by(*primary, Task.id.desc())
        .offset((f.page - 1) * f.page_size).limit(f.page_size)
    ).all()
    return project, list(tasks), total


def update_task(db: Session, user: User, task_id: int, data: TaskUpdate) -> tuple[Task, Project]:
    task = _get_task_or_404(db, task_id)
    project = task.project
    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise BusinessRuleError("No fields provided to update", code="empty_update")

    authorize(user, "task:update", task_resource(task, project))
    if changes.get("assignee_id") is not None:
        _ensure_assignee_is_member(project, changes["assignee_id"])

    # Evaluate the completion policy against the state the task would be in *after* the update.
    new_status = changes.get("status", task.status)
    if new_status == TaskStatus.COMPLETED:
        authorize(user, "task:complete", task_resource(task, project, overrides=changes))

    for field, value in changes.items():
        setattr(task, field, value)
    if "status" in changes:
        task.completed_at = (task.completed_at or utcnow()) if new_status == TaskStatus.COMPLETED else None
    db.commit()
    db.refresh(task)
    return task, project


def delete_task(db: Session, user: User, task_id: int) -> None:
    task = _get_task_or_404(db, task_id)
    authorize(user, "task:delete", task_resource(task, task.project))
    db.delete(task)
    db.commit()
    logger.info("Task %s deleted by user %s", task_id, user.id)
