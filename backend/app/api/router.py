from fastapi import APIRouter

from app.api.routes import auth, dashboard, projects, tasks, users
from app.schemas.common import ErrorResponse

api_router = APIRouter(
    responses={
        401: {"model": ErrorResponse, "description": "Missing, invalid, expired or revoked token"},
        403: {"model": ErrorResponse, "description": "Denied by an authorization policy"},
        404: {"model": ErrorResponse, "description": "Resource not found"},
        422: {"model": ErrorResponse, "description": "Validation or business-rule error"},
    }
)
for module in (auth, users, projects, tasks, dashboard):
    api_router.include_router(module.router)
