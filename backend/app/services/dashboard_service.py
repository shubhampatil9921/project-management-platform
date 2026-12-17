from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Project, ProjectMember, ProjectStatus, Task, TaskStatus, User
from app.schemas.dashboard import DashboardStats


def get_stats(db: Session, user: User) -> DashboardStats:
    member_projects = select(ProjectMember.project_id).where(ProjectMember.user_id == user.id)

    total_projects = db.scalar(select(func.count(Project.id)).where(Project.id.in_(member_projects))) or 0
    active_projects = db.scalar(
        select(func.count(Project.id)).where(Project.id.in_(member_projects), Project.status == ProjectStatus.ACTIVE)
    ) or 0

    by_status = dict(
        db.execute(
            select(Task.status, func.count(Task.id)).where(Task.project_id.in_(member_projects)).group_by(Task.status)
        ).all()
    )
    todo, in_progress, completed = (by_status.get(s, 0) for s in (TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED))

    overdue = db.scalar(
        select(func.count(Task.id)).where(
            Task.project_id.in_(member_projects), Task.status != TaskStatus.COMPLETED, Task.due_date < date.today()
        )
    ) or 0
    mine = db.scalar(
        select(func.count(Task.id)).where(
            Task.project_id.in_(member_projects), Task.assignee_id == user.id, Task.status != TaskStatus.COMPLETED
        )
    ) or 0

    return DashboardStats(
        total_projects=total_projects, active_projects=active_projects,
        total_tasks=todo + in_progress + completed, completed_tasks=completed,
        pending_tasks=todo + in_progress, todo_tasks=todo, in_progress_tasks=in_progress,
        overdue_tasks=overdue, assigned_to_me=mine,
    )
