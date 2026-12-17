"""A small, dependency-free policy engine.

Policies are data (YAML) rather than code, so authorization rules can change
without touching controllers or services.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml

logger = logging.getLogger(__name__)

DEFAULT_POLICY_FILE = Path(__file__).with_name("policies.yaml")


class PolicyConfigError(Exception):
    """Raised at startup when the policy file is malformed."""


def _in(left: Any, right: Any) -> bool:
    return right is not None and left in right


_OPERATORS: dict[str, Any] = {
    "eq": lambda a, b: a == b,
    "ne": lambda a, b: a != b,
    "in": _in,
    "not_in": lambda a, b: not _in(a, b),
    "is_null": lambda a, _: a is None,
    "is_not_null": lambda a, _: a is not None,
    "is_true": lambda a, _: a is True,
    "is_false": lambda a, _: a is False,
}
_UNARY_OPERATORS = {"is_null", "is_not_null", "is_true", "is_false"}


@dataclass(frozen=True)
class Policy:
    id: str
    action: str
    effect: str
    resource_type: str | None = None
    conditions: dict | None = None
    description: str = ""
    deny_message: str | None = None


@dataclass(frozen=True)
class Decision:
    allowed: bool
    action: str
    policy_id: str | None
    reason: str


def _resolve(path: str, context: dict) -> Any:
    current: Any = context
    for part in path.split("."):
        if isinstance(current, dict) and part in current:
            current = current[part]
        else:
            return None
    return current


def _evaluate(node: dict, context: dict) -> bool:
    if "all" in node:
        return all(_evaluate(n, context) for n in node["all"])
    if "any" in node:
        return any(_evaluate(n, context) for n in node["any"])
    if "not" in node:
        return not _evaluate(node["not"], context)
    left = _resolve(node["attr"], context)
    right = _resolve(node["ref"], context) if "ref" in node else node.get("value")
    return bool(_OPERATORS[node["op"]](left, right))


def _validate_node(node: Any, policy_id: str) -> None:
    if not isinstance(node, dict):
        raise PolicyConfigError(f"[{policy_id}] condition must be a mapping")
    group_keys = [k for k in ("all", "any", "not") if k in node]
    if group_keys:
        if len(node) != 1:
            raise PolicyConfigError(f"[{policy_id}] a group node must contain only '{group_keys[0]}'")
        children = node[group_keys[0]]
        for child in children if isinstance(children, list) else [children]:
            _validate_node(child, policy_id)
        return
    op = node.get("op")
    if "attr" not in node or op not in _OPERATORS:
        raise PolicyConfigError(f"[{policy_id}] leaf needs 'attr' and a valid 'op' ({sorted(_OPERATORS)})")
    if op not in _UNARY_OPERATORS and ("ref" in node) == ("value" in node):
        raise PolicyConfigError(f"[{policy_id}] operator '{op}' needs exactly one of 'ref' or 'value'")


class PolicyEngine:
    def __init__(self, policies: list[Policy]):
        self._by_action: dict[str, list[Policy]] = {}
        for policy in policies:
            self._by_action.setdefault(policy.action, []).append(policy)

    @classmethod
    def from_file(cls, path: str | Path | None = None) -> "PolicyEngine":
        path = Path(path) if path else DEFAULT_POLICY_FILE
        try:
            raw = yaml.safe_load(path.read_text(encoding="utf-8"))
        except (OSError, yaml.YAMLError) as exc:
            raise PolicyConfigError(f"Cannot load policy file {path}: {exc}") from exc
        return cls.from_dict(raw)

    @classmethod
    def from_dict(cls, raw: dict) -> "PolicyEngine":
        if not isinstance(raw, dict) or not isinstance(raw.get("policies"), list):
            raise PolicyConfigError("Policy document must contain a 'policies' list")
        policies, seen = [], set()
        for item in raw["policies"]:
            pid = item.get("id")
            if not pid or pid in seen:
                raise PolicyConfigError(f"Policy id missing or duplicated: {pid!r}")
            seen.add(pid)
            if not item.get("action"):
                raise PolicyConfigError(f"[{pid}] missing 'action'")
            if item.get("effect") not in ("allow", "deny"):
                raise PolicyConfigError(f"[{pid}] effect must be 'allow' or 'deny'")
            if item.get("conditions") is not None:
                _validate_node(item["conditions"], pid)
            policies.append(
                Policy(
                    id=pid,
                    action=item["action"],
                    effect=item["effect"],
                    resource_type=item.get("resource_type"),
                    conditions=item.get("conditions"),
                    description=(item.get("description") or "").strip(),
                    deny_message=(item.get("deny_message") or "").strip() or None,
                )
            )
        return cls(policies)

    @staticmethod
    def _matches(policy: Policy, context: dict) -> bool:
        return policy.conditions is None or _evaluate(policy.conditions, context)

    def evaluate(self, subject: dict, action: str, resource: dict) -> Decision:
        context = {"subject": subject, "resource": resource}
        applicable = [
            p for p in self._by_action.get(action, [])
            if p.resource_type in (None, resource.get("type"))
        ]
        if not applicable:  # default deny
            return Decision(False, action, None, f"No policy grants '{action}' on this resource")

        for policy in applicable:
            if policy.effect == "deny" and self._matches(policy, context):
                return Decision(False, action, policy.id, policy.deny_message or f"Denied by policy '{policy.id}'")

        for policy in applicable:
            if policy.effect == "allow" and self._matches(policy, context):
                return Decision(True, action, policy.id, policy.description or "Allowed")

        message = next((p.deny_message for p in applicable if p.deny_message), None)
        return Decision(False, action, None, message or f"You are not permitted to perform '{action}'")
