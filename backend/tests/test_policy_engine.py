"""Pure unit tests for the PBAC engine - no database, no HTTP."""
import pytest

from app.authz.engine import PolicyConfigError, PolicyEngine


def engine(*policies):
    return PolicyEngine.from_dict({"policies": list(policies)})


def pol(id, effect="allow", action="doc:read", conditions=None, **kw):
    return {"id": id, "action": action, "effect": effect, "conditions": conditions, **kw}


OWNER = {"attr": "subject.id", "op": "eq", "ref": "resource.owner_id"}


def test_default_deny_when_no_policy():
    d = engine().evaluate({"id": 1}, "doc:read", {"type": "doc"})
    assert not d.allowed


def test_allow_and_deny_by_condition():
    e = engine(pol("p", conditions=OWNER, deny_message="owner only"))
    assert e.evaluate({"id": 1}, "doc:read", {"type": "doc", "owner_id": 1}).allowed
    d = e.evaluate({"id": 2}, "doc:read", {"type": "doc", "owner_id": 1})
    assert not d.allowed and d.reason == "owner only"


def test_deny_overrides_allow():
    e = engine(pol("allow-all"), pol("deny-locked", effect="deny", conditions={"attr": "resource.locked", "op": "is_true"}))
    assert e.evaluate({"id": 1}, "doc:read", {"type": "doc", "locked": False}).allowed
    assert not e.evaluate({"id": 1}, "doc:read", {"type": "doc", "locked": True}).allowed


def test_resource_type_scoping():
    e = engine(pol("p", resource_type="doc"))
    assert e.evaluate({"id": 1}, "doc:read", {"type": "doc"}).allowed
    assert not e.evaluate({"id": 1}, "doc:read", {"type": "image"}).allowed


def test_any_all_not_groups_and_in_operator():
    cond = {"all": [
        {"attr": "subject.id", "op": "in", "ref": "resource.members"},
        {"not": {"attr": "resource.status", "op": "eq", "value": "archived"}},
        {"any": [{"attr": "resource.a", "op": "is_null"}, {"attr": "resource.b", "op": "is_not_null"}]},
    ]}
    e = engine(pol("p", conditions=cond))
    res = {"type": "x", "members": [1, 2], "status": "open", "a": None, "b": None}
    assert e.evaluate({"id": 1}, "doc:read", res).allowed
    assert not e.evaluate({"id": 3}, "doc:read", res).allowed
    assert not e.evaluate({"id": 1}, "doc:read", {**res, "status": "archived"}).allowed


def test_missing_attributes_never_grant_access():
    e = engine(pol("p", conditions=OWNER))
    assert not e.evaluate({"id": 1}, "doc:read", {"type": "doc"}).allowed  # owner_id absent -> None != 1


@pytest.mark.parametrize("bad", [
    pol("a", effect="maybe"),
    pol("a", conditions={"attr": "x", "op": "bogus", "value": 1}),
    pol("a", conditions={"attr": "x", "op": "eq"}),                      # missing operand
    pol("a", conditions={"attr": "x", "op": "eq", "ref": "y", "value": 1}),  # both operands
])
def test_invalid_policy_config_fails_fast(bad):
    with pytest.raises(PolicyConfigError):
        engine(bad)


def test_duplicate_policy_ids_rejected():
    with pytest.raises(PolicyConfigError):
        engine(pol("a"), pol("a"))


def test_shipped_policy_file_loads():
    assert PolicyEngine.from_file() is not None
