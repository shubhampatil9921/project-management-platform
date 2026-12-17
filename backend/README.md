# Project Management API (backend)

FastAPI + SQLAlchemy 2 + MySQL. JWT auth, centralized **Policy-Based Access Control** (no RBAC).

## Run
```bash
# from the repo root (API + MySQL, migrations run automatically)
docker compose up --build        # API on http://localhost:8000, Swagger UI at /docs

# or locally
cd backend && cp .env.example .env && pip install -r requirements-dev.txt
alembic upgrade head && uvicorn app.main:app --reload
pytest                           # tests use in-memory SQLite, no MySQL needed
```

## Layout
```
app/
  api/        routes (thin: parse -> service -> present) + auth dependencies
  services/   business logic; every protected operation calls authorize()
  authz/      PBAC: engine.py (evaluator), policies.yaml (rules), resources.py (ORM -> attributes)
  models/     SQLAlchemy models        schemas/  Pydantic request/response models
  core/       config, security (JWT/bcrypt), logging, exceptions + global handlers
alembic/      migrations               tests/    policy-engine unit tests + API tests
```

## Authorization
`authorize(user, action, resource)` is the single entry point. Rules live in `app/authz/policies.yaml`
(default-deny, deny-overrides, nested `all`/`any`/`not` conditions) - routes never contain permission checks.
Responses include a `permissions` object (e.g. `can_update`, `can_delete`) computed by the same engine, so
the UI can hide actions without duplicating rules.

## API (prefix `/api/v1`)
| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Users | `GET /users?search=` (member/assignee picker) |
| Projects | `POST/GET /projects`, `GET/PATCH/DELETE /projects/{id}` |
| Members | `GET/POST /projects/{id}/members`, `DELETE /projects/{id}/members/{user_id}` |
| Tasks | `POST/GET /projects/{id}/tasks` (`search,status,priority,assignee_id,sort_by,order,page,page_size`), `GET/PATCH/DELETE /tasks/{id}` |
| Dashboard | `GET /dashboard/stats` |

Success: `{"success": true, "message": "...", "data": ...}` - lists: `data = {items,total,page,page_size,pages}`.
Error: `{"success": false, "error": {"code","message","details"}}`. Full spec: `docs/openapi.json` or `/docs`.
