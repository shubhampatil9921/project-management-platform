from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import UnauthorizedError
from app.core.security import TokenPayload, decode_access_token
from app.db.session import get_db
from app.models import RevokedToken, User

bearer_scheme = HTTPBearer(auto_error=False, description="JWT access token obtained from /auth/login")

DbSession = Annotated[Session, Depends(get_db)]


def get_token_payload(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)], db: DbSession
) -> TokenPayload:
    if credentials is None:
        raise UnauthorizedError("Authentication credentials were not provided", code="not_authenticated")
    payload = decode_access_token(credentials.credentials)
    if db.get(RevokedToken, payload.jti) is not None:
        raise UnauthorizedError("Token has been revoked", code="token_revoked")
    return payload


def get_current_user(payload: Annotated[TokenPayload, Depends(get_token_payload)], db: DbSession) -> User:
    user = db.get(User, payload.user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("User not found or inactive", code="user_inactive")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
TokenPayloadDep = Annotated[TokenPayload, Depends(get_token_payload)]
