from tests.conftest import API


def test_register_login_me(client):
    r = client.post(f"{API}/auth/register", json={"email": "A@Example.com", "full_name": "Ann", "password": "secret123"})
    assert r.status_code == 201
    assert r.json()["data"]["email"] == "a@example.com"
    assert "password" not in r.text

    r = client.post(f"{API}/auth/login", json={"email": "a@example.com", "password": "secret123"})
    assert r.status_code == 200
    token = r.json()["data"]["access_token"]
    me = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["data"]["full_name"] == "Ann"


def test_duplicate_email_conflict(client):
    body = {"email": "a@example.com", "full_name": "Ann", "password": "secret123"}
    assert client.post(f"{API}/auth/register", json=body).status_code == 201
    r = client.post(f"{API}/auth/register", json=body)
    assert r.status_code == 409 and r.json()["error"]["code"] == "email_taken"


def test_weak_password_rejected(client):
    r = client.post(f"{API}/auth/register", json={"email": "a@example.com", "full_name": "Ann", "password": "abcdefgh"})
    assert r.status_code == 422
    assert r.json()["success"] is False and r.json()["error"]["code"] == "validation_error"


def test_wrong_password(client):
    client.post(f"{API}/auth/register", json={"email": "a@example.com", "full_name": "Ann", "password": "secret123"})
    r = client.post(f"{API}/auth/login", json={"email": "a@example.com", "password": "nope12345"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "invalid_credentials"
    r = client.post(f"{API}/auth/login", json={"email": "ghost@example.com", "password": "nope12345"})
    assert r.status_code == 401


def test_protected_routes_require_valid_token(client):
    assert client.get(f"{API}/projects").status_code == 401
    r = client.get(f"{API}/projects", headers={"Authorization": "Bearer garbage"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "token_invalid"


def test_logout_revokes_token(client, make_user):
    u = make_user("ann")
    assert client.get(f"{API}/auth/me", headers=u.h).status_code == 200
    assert client.post(f"{API}/auth/logout", headers=u.h).status_code == 200
    r = client.get(f"{API}/auth/me", headers=u.h)
    assert r.status_code == 401 and r.json()["error"]["code"] == "token_revoked"
