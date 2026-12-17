from tests.conftest import API, new_task

FULL = {"description": "details", "due_date": "2030-01-01"}


def test_only_members_can_create_tasks(client, world):
    r = client.post(f"{API}/projects/{world.pid}/tasks", json={"title": "x"}, headers=world.outsider.h)
    assert r.status_code == 403
    t = new_task(client, world.alice, world.pid, priority="high")
    assert t["creator"]["id"] == world.alice.id and t["status"] == "todo" and t["priority"] == "high"


def test_assignee_must_be_member(client, world):
    r = client.post(f"{API}/projects/{world.pid}/tasks", json={"title": "x", "assignee_id": world.outsider.id}, headers=world.owner.h)
    assert r.status_code == 422 and r.json()["error"]["code"] == "assignee_not_member"


def test_update_policy_creator_or_assignee_only(client, world):
    # alice creates, assigns to bob. owner (neither) must NOT be able to update.
    t = new_task(client, world.alice, world.pid, assignee_id=world.bob.id)
    url = f"{API}/tasks/{t['id']}"
    assert client.patch(url, json={"title": "new"}, headers=world.owner.h).status_code == 403
    assert client.patch(url, json={"title": "by creator"}, headers=world.alice.h).status_code == 200
    r = client.patch(url, json={"status": "in_progress"}, headers=world.bob.h)  # assignee
    assert r.status_code == 200 and r.json()["data"]["status"] == "in_progress"
    assert client.patch(url, json={"title": "x"}, headers=world.outsider.h).status_code == 403


def test_delete_policy_requires_todo_and_owner(client, world):
    t = new_task(client, world.alice, world.pid)
    url = f"{API}/tasks/{t['id']}"
    assert client.delete(url, headers=world.alice.h).status_code == 403   # creator but not owner
    client.patch(url, json={"status": "in_progress"}, headers=world.alice.h)
    assert client.delete(url, headers=world.owner.h).status_code == 403   # owner but not Todo
    client.patch(url, json={"status": "todo"}, headers=world.alice.h)
    assert client.delete(url, headers=world.owner.h).status_code == 204   # both satisfied
    assert client.get(url, headers=world.owner.h).status_code == 404


def test_completion_policy(client, world):
    t = new_task(client, world.alice, world.pid)  # no assignee, no description/due date
    url = f"{API}/tasks/{t['id']}"
    r = client.patch(url, json={"status": "completed"}, headers=world.alice.h)
    assert r.status_code == 403  # no assignee

    r = client.patch(url, json={"status": "completed", "assignee_id": world.bob.id}, headers=world.alice.h)
    assert r.status_code == 403  # assignee now set but description + due date missing

    r = client.patch(url, json={"status": "completed", "assignee_id": world.bob.id, **FULL}, headers=world.alice.h)
    assert r.status_code == 200 and r.json()["data"]["completed_at"] is not None

    # a completed task cannot be silently stripped of its required data
    assert client.patch(url, json={"assignee_id": None}, headers=world.alice.h).status_code == 403
    # re-opening clears completed_at
    r = client.patch(url, json={"status": "in_progress"}, headers=world.alice.h)
    assert r.json()["data"]["completed_at"] is None


def test_create_directly_as_completed_is_policy_checked(client, world):
    r = client.post(f"{API}/projects/{world.pid}/tasks", json={"title": "x", "status": "completed"}, headers=world.alice.h)
    assert r.status_code == 403
    r = client.post(f"{API}/projects/{world.pid}/tasks",
                    json={"title": "x", "status": "completed", "assignee_id": world.bob.id, **FULL}, headers=world.alice.h)
    assert r.status_code == 201


def test_permission_flags_reflect_policies(client, world):
    t = new_task(client, world.alice, world.pid)
    as_owner = client.get(f"{API}/tasks/{t['id']}", headers=world.owner.h).json()["data"]["permissions"]
    as_alice = client.get(f"{API}/tasks/{t['id']}", headers=world.alice.h).json()["data"]["permissions"]
    assert as_owner == {"can_update": False, "can_delete": True}
    assert as_alice == {"can_update": True, "can_delete": False}


def test_view_task_requires_membership(client, world):
    t = new_task(client, world.alice, world.pid)
    assert client.get(f"{API}/tasks/{t['id']}", headers=world.outsider.h).status_code == 403
    assert client.get(f"{API}/projects/{world.pid}/tasks", headers=world.outsider.h).status_code == 403


def test_search_filter_sort_pagination(client, world):
    for i in range(12):
        new_task(client, world.owner, world.pid, title=f"Task {i:02d}", priority=["low", "medium", "high"][i % 3],
                 **({"description": "special sauce"} if i == 5 else {}))
    t = new_task(client, world.owner, world.pid, title="Urgent 100%_done", priority="high")
    client.patch(f"{API}/tasks/{t['id']}", json={"status": "in_progress"}, headers=world.owner.h)
    base = f"{API}/projects/{world.pid}/tasks"

    page = client.get(base, params={"page": 2, "page_size": 5}, headers=world.alice.h).json()["data"]
    assert page["total"] == 13 and page["pages"] == 3 and len(page["items"]) == 5 and page["page"] == 2

    assert client.get(base, params={"search": "sauce"}, headers=world.alice.h).json()["data"]["total"] == 1
    assert client.get(base, params={"search": "100%_"}, headers=world.alice.h).json()["data"]["total"] == 1  # wildcards escaped
    assert client.get(base, params={"status": "in_progress"}, headers=world.alice.h).json()["data"]["total"] == 1
    high = client.get(base, params={"priority": "high"}, headers=world.alice.h).json()["data"]
    assert high["total"] == 5 and all(i["priority"] == "high" for i in high["items"])
    combo = client.get(base, params={"priority": "high", "status": "in_progress"}, headers=world.alice.h).json()["data"]
    assert combo["total"] == 1

    by_prio = client.get(base, params={"sort_by": "priority", "order": "desc", "page_size": 3}, headers=world.alice.h).json()["data"]
    assert all(i["priority"] == "high" for i in by_prio["items"])
    by_title = client.get(base, params={"sort_by": "title", "order": "asc"}, headers=world.alice.h).json()["data"]["items"]
    assert by_title[0]["title"] == "Task 00"

    assert client.get(base, params={"status": "bogus"}, headers=world.alice.h).status_code == 422
    assert client.get(base, params={"page_size": 1000}, headers=world.alice.h).status_code == 422


def test_empty_update_and_null_title_rejected(client, world):
    t = new_task(client, world.alice, world.pid)
    url = f"{API}/tasks/{t['id']}"
    assert client.patch(url, json={}, headers=world.alice.h).status_code == 422
    assert client.patch(url, json={"title": None}, headers=world.alice.h).status_code == 422


def test_dashboard_stats(client, world):
    a = new_task(client, world.owner, world.pid, assignee_id=world.alice.id, due_date="2000-01-01")
    new_task(client, world.owner, world.pid)
    done = new_task(client, world.owner, world.pid, assignee_id=world.alice.id, **FULL)
    client.patch(f"{API}/tasks/{done['id']}", json={"status": "completed"}, headers=world.owner.h)
    client.patch(f"{API}/projects/{world.pid}", json={"status": "archived"}, headers=world.owner.h)
    client.post(f"{API}/projects", json={"name": "Second"}, headers=world.owner.h)

    s = client.get(f"{API}/dashboard/stats", headers=world.alice.h).json()["data"]
    assert s == {"total_projects": 1, "active_projects": 0, "total_tasks": 3, "completed_tasks": 1,
                 "pending_tasks": 2, "todo_tasks": 2, "in_progress_tasks": 0, "overdue_tasks": 1, "assigned_to_me": 1}
    o = client.get(f"{API}/dashboard/stats", headers=world.owner.h).json()["data"]
    assert o["total_projects"] == 2 and o["active_projects"] == 1
    assert client.get(f"{API}/dashboard/stats", headers=world.outsider.h).json()["data"]["total_tasks"] == 0


def test_health_and_unknown_route_envelope(client):
    assert client.get("/health").json() == {"status": "ok"}
    r = client.get(f"{API}/nope")
    assert r.status_code == 404 and r.json()["success"] is False
