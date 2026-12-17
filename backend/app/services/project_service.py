import logging

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.authz import authorize
from app.authz.resources import project_resource
from app.core.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.models import Project, ProjectMember, ProjectStatus, Task, TaskStatus, User
from app.schemas.project import MemberAdd, ProjectCreate, ProjectUpdate

logger = logging.getLogger(__name__)


def get_project_or_404(db: Session, project_id: int) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError("Project not found", code="project_not_found")
    return project


def get_project(db: Session, user: User, project_id: int) -> Project:
    project = get_project_or_404(db, project_id)
    authorize(user, "project:view", project_resource(project))
    return project


def create_project(db: Session, user: User, data: ProjectCreate) -> Project:
    project = Project(name=data.name, description=data.description, owner_id=user.id, status=ProjectStatus.ACTIVE)
    project.members.append(ProjectMember(user_id=user.id))  # owner is always a member
    db.add(project)
    db.commit()
    db.refresh(project)
    logger.info("Project %s created by user %s", project.id, user.id)
    return project


def list_projects(
    db: Session, user: User, *, page: int, page_size: int, search: str | None, status: ProjectStatus | None
) -> tuple[list[Project], int]:
    """Visibility policy (project:view) applied as a query filter: only member projects are ever loaded."""
    conds = [ProjectMember.user_id == user.id]
    if search:
        term = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        conds.append(Project.name.ilike(f"%{term}%", escape="\\"))
    if status:
        conds.append(Project.status == status)

    base = select(Project).join(ProjectMember, ProjectMember.project_id == Project.id).where(*conds)
    total = db.scalar(
        select(func.count(Project.id)).join(ProjectMember, ProjectMember.project_id == Project.id).where(*conds)
    )
    projects = db.scalars(
        base.order_by(Project.created_at.desc(), Project.id.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return list(projects), total or 0


def project_stats(db: Session, project_ids: list[int]) -> dict[int, dict[str, int]]:
    stats = {pid: {"total": 0, "completed": 0} for pid in project_ids}
    if not project_ids:
        return stats
    rows = db.execute(
        select(Task.project_id, Task.status, func.count(Task.id))
        .where(Task.project_id.in_(project_ids))
        .group_by(Task.project_id, Task.status)
    )
    for project_id, status, count in rows:
        stats[project_id]["total"] += count
        if status == TaskStatus.COMPLETED:
            stats[project_id]["completed"] += count
    return stats


def update_project(db: Session, user: User, project_id: int, data: ProjectUpdate) -> Project:
    project = get_project_or_404(db, project_id)
    authorize(user, "project:update", project_resource(project))
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project


def delete_project(db: Session, user: User, project_id: int) -> None:
    project = get_project_or_404(db, project_id)
    authorize(user, "project:delete", project_resource(project))
    db.delete(project)  # members and tasks are removed by FK ON DELETE CASCADE
    db.commit()
    logger.info("Project %s deleted by user %s", project_id, user.id)


# ------------------------------------------------------------------ members
def list_members(db: Session, user: User, project_id: int) -> tuple[Project, list[ProjectMember]]:
    project = get_project(db, user, project_id)
    return project, sorted(project.members, key=lambda m: (m.user_id != project.owner_id, m.joined_at, m.user_id))


def add_member(db: Session, user: User, project_id: int, data: MemberAdd) -> tuple[Project, ProjectMember]:
    project = get_project_or_404(db, project_id)
    authorize(user, "project:manage_members", project_resource(project))

    stmt = select(User).where(User.id == data.user_id) if data.user_id else select(User).where(User.email == data.email.lower())
    target = db.scalar(stmt)
    if target is None or not target.is_active:
        raise NotFoundError("User not found", code="user_not_found")
    if target.id in project.member_ids:
        raise ConflictError("User is already a member of this project", code="already_member")

    member = ProjectMember(project_id=project.id, user_id=target.id)
    db.add(member)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ConflictError("User is already a member of this project", code="already_member")
    db.refresh(project)
    db.refresh(member)
    return project, member


def remove_member(db: Session, user: User, project_id: int, member_user_id: int) -> None:
    project = get_project_or_404(db, project_id)
    authorize(user, "project:manage_members", project_resource(project))

    member = next((m for m in project.members if m.user_id == member_user_id), None)
    if member is None:
        raise NotFoundError("User is not a member of this project", code="member_not_found")
    if member_user_id == project.owner_id:
        raise BusinessRuleError("The project owner cannot be removed", code="cannot_remove_owner")

    # Tasks assigned to the removed member become unassigned.
    db.execute(update(Task).where(Task.project_id == project.id, Task.assignee_id == member_user_id).values(assignee_id=None))
    db.delete(member)
    db.commit()
