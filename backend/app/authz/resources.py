"""Adapters that turn ORM objects into plain attribute dicts for the policy engine.

Keeping this mapping in one place means policies never touch the ORM and the
engine stays trivially testable.
"""
from typing import Any

from app.models import Project, Task


def _value(v: Any) -> Any:
    return v.value if hasattr(v, "value") else v


def _has_text(v: str | None) -> bool:
    return bool(v and v.strip())


def project_resource(project: Project) -> dict[str, Any]:
    return {
        "type": "project",
        "id": project.id,
        "owner_id": project.owner_id,
        "member_ids": project.member_ids,
        "status": _value(project.status),
    }


def task_resource(task: Task, project: Project, overrides: dict[str, Any] | None = None) -> dict[str, Any]:
    """Describe a task. `overrides` lets callers evaluate a *proposed* state
    (e.g. "may this task be completed after the requested changes?")."""
    data: dict[str, Any] = {
        "title": task.title,
        "description": task.description,
        "status": _value(task.status),
        "priority": _value(task.priority),
        "due_date": task.due_date,
        "assignee_id": task.assignee_id,
    }
    data.update({k: _value(v) for k, v in (overrides or {}).items()})
    return {
        "type": "task",
        "id": task.id,
        "project_id": project.id,
        "project_owner_id": project.owner_id,
        "project_member_ids": project.member_ids,
        "created_by_id": task.creator_id,
        **data,
        # "All required information completed" = title, description, assignee and due date.
        "required_fields_complete": (
            _has_text(data["title"]) and _has_text(data["description"])
            and data["assignee_id"] is not None and data["due_date"] is not None
        ),
    }
