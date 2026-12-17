from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession, TokenPayloadDep
from app.schemas.auth import LoginRequest, RegisterRequest, TokenData
from app.schemas.common import ApiResponse
from app.schemas.user import UserOut
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=ApiResponse[UserOut], status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: DbSession):
    user = auth_service.register_user(db, data)
    return ApiResponse(message="Registration successful", data=UserOut.model_validate(user))


@router.post("/login", response_model=ApiResponse[TokenData])
def login(data: LoginRequest, db: DbSession):
    return ApiResponse(message="Login successful", data=auth_service.login(db, data))


@router.post("/logout", response_model=ApiResponse[None])
def logout(payload: TokenPayloadDep, db: DbSession):
    """Revokes the presented token; it can no longer be used even before it expires."""
    auth_service.logout(db, payload)
    return ApiResponse(message="Logged out successfully")


@router.get("/me", response_model=ApiResponse[UserOut])
def me(user: CurrentUser):
    return ApiResponse(data=UserOut.model_validate(user))
