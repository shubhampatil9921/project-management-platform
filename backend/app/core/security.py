import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from app.core.config import settings
from app.core.exceptions import UnauthorizedError


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=settings.bcrypt_rounds)).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


@dataclass(frozen=True)
class TokenPayload:
    user_id: int
    jti: str
    expires_at: datetime  # timezone-aware UTC


def create_access_token(user_id: int) -> tuple[str, TokenPayload]:
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.access_token_expire_minutes)
    jti = uuid.uuid4().hex
    token = jwt.encode(
        {"sub": str(user_id), "jti": jti, "type": "access", "iat": now, "exp": expires_at},
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    return token, TokenPayload(user_id=user_id, jti=jti, expires_at=expires_at)


def decode_access_token(token: str) -> TokenPayload:
    try:
        data = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "sub", "jti"]},
        )
        if data.get("type") != "access":
            raise jwt.InvalidTokenError("wrong token type")
        return TokenPayload(
            user_id=int(data["sub"]),
            jti=data["jti"],
            expires_at=datetime.fromtimestamp(data["exp"], tz=timezone.utc),
        )
    except jwt.ExpiredSignatureError:
        raise UnauthorizedError("Token has expired", code="token_expired")
    except (jwt.InvalidTokenError, ValueError):
        raise UnauthorizedError("Invalid authentication token", code="token_invalid")
