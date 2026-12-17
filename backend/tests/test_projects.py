from tests.conftest import API


def test_create_and_list_only_member_projects(client, make_user):
    a, b = make_user("ann"), make_user("ben")
    client.post(f"{API}/projects", json={"name": "A-proj"}, headers=a.h)
    client.post(f"{API}/projects", json={"name": "B-proj"}, headers=b.h)
    r = client.get(f"{API}/projects", headers=a.h)
    data = r.json()["data"]
    assert data["total"] == 1 and data["items"][0]["name"] == "A-proj"
    assert data["items"][0]["permissions"]["can_delete"] is True


def test_view_policy_non_member_forbidden(client, world):
    r = client.get(f"{API}/projects/{world.pid}", headers=world.outsider.h)
    assert r.status_code == 403 and r.json()["error"]["code"] == "policy_denied"
    assert client.get(f"{API}/projects/{world.pid}", headers=world.alice.h).status_code == 200


def test_update_policy_owner_only(client, world):
    url = f"{API}/projects/{world.pid}"
    assert client.patch(url, json={"name": "Hacked"}, headers=world.alice.h).status_code == 403
    r = client.patch(url, json={"name": "Apollo 2", "status": "archived"}, headers=world.owner.h)
    assert r.status_code == 200 and r.json()["data"]["status"] == "archived"


def test_delete_policy_owner_only_and_cascades(client, world):
    url = f"{API}/projects/{world.pid}"
    client.post(f"{API}/projects/{world.pid}/tasks", json={"title": "T"}, headers=world.alice.h)
    assert client.delete(url, headers=world.alice.h).status_code == 403
    assert client.delete(url, headers=world.owner.h).status_code == 204
    assert client.get(url, headers=world.owner.h).status_code == 404


def test_member_management(client, world, make_user):
    base = f"{API}/projects/{world.pid}/members"
    newbie = make_user("newbie")
    assert client.post(base, json={"user_id": newbie.id}, headers=world.alice.h).status_code == 403  # owner only
    assert client.post(base, json={"email": newbie.email}, headers=world.owner.h).status_code == 201
    assert client.post(base, json={"user_id": newbie.id}, headers=world.owner.h).status_code == 409
    assert client.post(base, json={"user_id": 99999}, headers=world.owner.h).status_code == 404
    assert client.post(base, json={}, headers=world.owner.h).status_code == 422

    members = client.get(base, headers=newbie.h).json()["data"]
    assert members[0]["is_owner"] is True and len(members) == 4

    assert client.delete(f"{base}/{world.owner.id}", headers=world.owner.h).status_code == 422  # owner can't be removed
    assert client.delete(f"{base}/{newbie.id}", headers=world.owner.h).status_code == 204
    assert client.get(f"{API}/projects/{world.pid}", headers=newbie.h).status_code == 403  # access gone


def test_removed_member_tasks_become_unassigned(client, world):
    t = client.post(f"{API}/projects/{world.pid}/tasks", json={"title": "T", "assignee_id": world.bob.id}, headers=world.owner.h).json()["data"]
    client.delete(f"{API}/projects/{world.pid}/members/{world.bob.id}", headers=world.owner.h)
    assert client.get(f"{API}/tasks/{t['id']}", headers=world.owner.h).json()["data"]["assignee"] is None


def test_project_not_found_and_validation(client, make_user):
    u = make_user("ann")
    assert client.get(f"{API}/projects/999", headers=u.h).status_code == 404
    assert client.post(f"{API}/projects", json={"name": "   "}, headers=u.h).status_code == 422
