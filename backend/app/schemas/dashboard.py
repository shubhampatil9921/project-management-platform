from pydantic import BaseModel


class DashboardStats(BaseModel):
    total_projects: int
    active_projects: int
    total_tasks: int
    completed_tasks: int
    pending_tasks: int  # todo + in progress
    todo_tasks: int
    in_progress_tasks: int
    overdue_tasks: int
    assigned_to_me: int  # open tasks assigned to the current user
