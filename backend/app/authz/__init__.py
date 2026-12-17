"""Authorization layer. The only public surface is `authorize` / `is_allowed` / `decide`."""
import logging
from functools import lru_cache
from typing import Any

from app.authz.engine import Decision, PolicyEngine
from app.core.config import settings
from app.core.exceptions import ForbiddenError
from app.models import User

logger = logging.getLogger("app.authz")

__all__ = ["authorize", "is_allowed", "decide", "get_policy_engine"]


@lru_cache
def get_policy_engine() -> PolicyEngine:
    return PolicyEngine.from_file(settings.policy_file)


def _subject(user: User) -> dict[str, Any]:
    return {"id": user.id, "email": user.email, "is_active": user.is_active}


def decide(user: User, action: str, resource: dict[str, Any]) -> Decision:
    return get_policy_engine().evaluate(_subject(user), action, resource)


def is_allowed(user: User, action: str, resource: dict[str, Any]) -> bool:
    return decide(user, action, resource).allowed


def authorize(user: User, action: str, resource: dict[str, Any]) -> None:
    """authorize(user, action, resource) -> None, or raises ForbiddenError."""
    decision = decide(user, action, resource)
    if not decision.allowed:
        logger.info("DENY user=%s action=%s resource=%s:%s", user.id, action, resource.get("type"), resource.get("id"))
        raise ForbiddenError(decision.reason, code="policy_denied", details={"action": action})
    logger.debug("ALLOW user=%s action=%s policy=%s", user.id, action, decision.policy_id)
