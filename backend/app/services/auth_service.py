import logging

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import (
    TokenPayload, create_access_token, hash_password, verify_password,
)
from app.core.time import utcnow
from app.models import RevokedToken, User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenData
from app.schemas.user import UserOut

logger = logging.getLogger(__name__)

# Verified against when the email is unknown so response time doesn't reveal which emails exist.
_DUMMY_HASH = hash_password("not-a-real-password-1")


def register_user(db: Session, data: RegisterRequest) -> User:
    if db.scalar(select(User.id).where(User.email == data.email)):
        raise ConflictError("A user with this email already exists", code="email_taken")
    user = User(email=data.email, full_name=data.full_name, hashed_password=hash_password(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # lost a race with a concurrent registration
        db.rollback()
        raise ConflictError("A user with this email already exists", code="email_taken")
    db.refresh(user)
    logger.info("Registered user id=%s", user.id)
    return user


def login(db: Session, data: LoginRequest) -> TokenData:
    user = db.scalar(select(User).where(User.email == data.email))
    password_ok = verify_password(data.password, user.hashed_password if user else _DUMMY_HASH)
    if not user or not password_ok or not user.is_active:
        logger.info("Failed login for %s", data.email)
        raise UnauthorizedError("Invalid email or password", code="invalid_credentials")
    token, _ = create_access_token(user.id)
    return TokenData(
        access_token=token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=UserOut.model_validate(user),
    )


def logout(db: Session, payload: TokenPayload) -> None:
    """Revoke the presented token. Expired rows are purged opportunistically."""
    db.execute(delete(RevokedToken).where(RevokedToken.expires_at < utcnow()))
    db.add(RevokedToken(jti=payload.jti, expires_at=payload.expires_at.replace(tzinfo=None)))
    db.commit()
