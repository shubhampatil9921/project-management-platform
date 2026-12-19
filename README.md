# Taskboard: Project Management Platform

A lightweight project management app inspired by Jira and Trello. People register, create projects, add members, and manage tasks with a status, priority, due date and assignee. Access is controlled by a centralized **Policy-Based Access Control (PBAC)** layer, not roles.

- **Backend:** FastAPI, SQLAlchemy 2, MySQL, Alembic, JWT
- **Frontend:** React (JavaScript), Vite, Tailwind CSS, axios, React Hook Form, dnd-kit
- **DevOps:** Docker and Docker Compose (one command starts everything)

## Table of contents

1. [Features](#features)
2. [Architecture overview](#architecture-overview)
3. [Technology choices](#technology-choices)
4. [Project structure](#project-structure)
5. [Setup and run](#setup-and-run)
6. [Docker instructions](#docker-instructions)
7. [Environment variables](#environment-variables)
8. [Authorization: how PBAC works](#authorization-how-pbac-works)
9. [Database design](#database-design)
10. [API documentation](#api-documentation)
11. [Testing](#testing)
12. [Assumptions made](#assumptions-made)
13. [Trade-offs considered](#trade-offs-considered)
14. [Not implemented / future work](#not-implemented--future-work)

## Features

**Authentication:** register, login, logout, protected APIs, bcrypt password hashing, JWT validation. Logout revokes the token on the server, so it stops working immediately.

**Projects:** create, view, update and delete projects; add and remove members.

**Tasks:** create, view, update and delete tasks; search; filter by status, priority and assignee; sort; paginate. Each task has a title, description, assignee, priority, status, due date, creator and timestamps.

**Dashboard:** total projects, active projects, total tasks, completed tasks and pending tasks, plus overdue tasks, tasks assigned to you, and recent projects.

**Frontend UX:** login, registration, dashboard, project list, project details, task details; form validation, loading indicators, empty states, error states with retry, toast feedback, confirm dialogs, and a responsive layout with a sidebar for navigation, and a Light / Dark / System theme. Task status can change from a dropdown or by **drag and drop** on a Kanban board.

**Authorization:** nine policies in a YAML file, evaluated by a small engine behind a single `authorize(user, action, resource)` call.

## Architecture overview

```mermaid
flowchart LR
  Browser["React single-page app"] -->|"JSON + Bearer JWT"| API["FastAPI /api/v1"]
  API --> Authz["PBAC engine + policies.yaml"]
  API --> DB[("MySQL")]
```

The backend has four layers, each with one job:

```
Route     (app/api/routes)   parse the request, call a service, return the response
Service   (app/services)     business logic; calls authorize() before protected work
Authz     (app/authz)        decides allow or deny from the policy file
Models    (app/models)       SQLAlchemy tables and queries
```

- Routes hold no business logic and no permission checks.
- Services never decide permissions themselves; they call `authorize`.
- The authorization layer works on plain dictionaries and knows nothing about HTTP or the ORM.
- Presenters build responses and add per-user `permissions` flags (such as `can_update`), computed by the same engine, so the UI can hide actions without copying any rules.

The frontend talks to the API only through one hook, `useApi`, which attaches the token, cleans query parameters, normalizes errors and signs the user out on a 401.

Per-app quick notes (layout, commands, API summary) are in [`backend/README.md`](backend/README.md) and [`frontend/README.md`](frontend/README.md).

## Technology choices

| Area | Choice | Why |
|---|---|---|
| API framework | FastAPI | Typed validation, automatic OpenAPI/Swagger, simple dependency injection |
| Database | MySQL 8 | Relational, mature, a permitted choice for the assignment |
| ORM and migrations | SQLAlchemy 2, Alembic | Portable queries and versioned schema changes |
| Auth | JWT (PyJWT) and bcrypt | Stateless access tokens, slow salted password hashing |
| Authorization | Custom PBAC engine with YAML policies | Rules are data, separate from business logic, easy to read and change |
| Frontend | React (JavaScript) with Vite | Required stack; fast tooling |
| API calls | axios, wrapped in a `useApi` hook | One place for tokens, errors and loading state |
| Forms | React Hook Form | Declarative validation with little re-rendering |
| Styling | Tailwind CSS v4 | Responsive utility classes |
| Drag and drop | dnd-kit | Works with mouse and touch |
| Tests | pytest, Vitest, Testing Library | Match each side's toolchain |
| Containers | Docker, Docker Compose | Single-command startup |

## Project structure

```
project-management-platform/
├── backend/
│   ├── app/
│   │   ├── api/            routes and auth dependencies
│   │   ├── authz/          policies.yaml, engine.py, resources.py
│   │   ├── core/           config, security, logging, exceptions, handlers
│   │   ├── db/             engine and session
│   │   ├── models/         SQLAlchemy models
│   │   ├── schemas/        Pydantic request and response models
│   │   ├── services/       business logic and presenters
│   │   └── main.py         app factory
│   ├── alembic/            migrations
│   ├── docs/openapi.json   exported API specification
│   ├── tests/              unit and API tests
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/     UI kit, forms, task board, members panel
│   │   ├── context/        auth, toast and theme providers
│   │   ├── hooks/          useApi, useDebounce
│   │   ├── pages/          Login, Register, Dashboard, Projects, ProjectDetails, TaskDetails
│   │   └── utils/          token storage, formatting helpers
│   ├── e2e/                end-to-end test against a live API
│   ├── Dockerfile
│   └── .env.example
├── docker-compose.yml
└── .env.example
```

## Setup and run

### Option 1: Docker (recommended)

Requires Docker with the Compose plugin.

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |
| Health check | http://localhost:8000/health |

No `.env` file is needed; every setting has a working default. Register a new account in the app to start.

### Option 2: Local development

Requires Python 3.10+, Node 20.19+ (or 22), and MySQL 8.

**1. Create the database.** Alembic creates tables but not the database itself.

```sql
CREATE DATABASE pm_db CHARACTER SET utf8mb4;
-- optional dedicated user:
CREATE USER 'pm_user'@'localhost' IDENTIFIED BY 'pm_password';
GRANT ALL PRIVILEGES ON pm_db.* TO 'pm_user'@'localhost';
```

**2. Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                 # edit DATABASE_URL to match your MySQL
alembic upgrade head                 # creates the tables
uvicorn app.main:app --reload        # http://localhost:8000/docs
```

**3. Frontend**

```bash
cd frontend
cp .env.example .env                 # VITE_API_BASE_URL=http://localhost:8000/api/v1
npm install
npm run dev                          # http://localhost:5173
```

## Docker instructions

`docker-compose.yml` defines three services:

| Service | Image | Notes |
|---|---|---|
| `db` | `mysql:8.4` | Data persists in the `mysql_data` volume; a health check gates the backend |
| `backend` | built from `backend/` | Runs `alembic upgrade head` on start, then uvicorn; non-root user; health check |
| `frontend` | built from `frontend/` | Vite build served by nginx, with fallback to `index.html` for client-side routes |

Useful commands:

```bash
docker compose up --build -d        # run in the background
docker compose ps                   # service status
docker compose logs -f backend      # follow one service's logs
docker compose down                 # stop (data is kept)
docker compose down -v              # stop and delete the database volume
```

Notes:

- `VITE_API_BASE_URL` is baked into the frontend at build time, and it is the **browser** that calls the API. If you change it, rebuild with `--build`.
- `CORS_ORIGINS` must include the origin the frontend is served from (default `http://localhost:5173`).
- The compose database does not publish a port to your machine, so it will not clash with a local MySQL on 3306.

## Environment variables

**Root `.env`** (used by Docker Compose; every value has a default, see `.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `MYSQL_ROOT_PASSWORD` | `root_password` | MySQL root password |
| `MYSQL_DATABASE` | `pm_db` | Database name |
| `MYSQL_USER` | `pm_user` | Application database user |
| `MYSQL_PASSWORD` | `pm_password` | Application database password |
| `JWT_SECRET_KEY` | `change-me-in-production` | Token signing key; **change this** |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Token lifetime |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Allowed frontend origins |
| `BACKEND_PORT` | `8000` | Host port for the API |
| `FRONTEND_PORT` | `5173` | Host port for the web app |
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | API address baked into the frontend build |

**`backend/.env`** (local development):

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `mysql+pymysql://pm_user:pm_password@localhost:3306/pm_db?charset=utf8mb4` | Database connection (URL-encode special characters in the password) |
| `JWT_SECRET_KEY` | `change-me-in-production` | Token signing key |
| `JWT_ALGORITHM` | `HS256` | Signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Token lifetime |
| `BCRYPT_ROUNDS` | `12` | Password hashing cost (tests lower it for speed) |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Allowed origins |
| `ENVIRONMENT` | `development` | Set `production` to enable the insecure-secret warning |
| `LOG_LEVEL` | `INFO` | Logging level |
| `APP_NAME` | `Project Management API` | Title shown in Swagger |
| `POLICY_FILE` | built-in `policies.yaml` | Optional path to a custom policy file |

**`frontend/.env`:** `VITE_API_BASE_URL` only.

Generate a strong secret with: `python -c "import secrets; print(secrets.token_urlsafe(48))"`

## Authorization: how PBAC works

Role-Based Access Control is intentionally **not** used. Every protected operation calls one function:

```python
authorize(user, action, resource)   # returns None if allowed, raises 403 policy_denied otherwise
```

The rules live in [`backend/app/authz/policies.yaml`](backend/app/authz/policies.yaml). The engine is default-deny with deny-overrides:

1. Find the policies for the action and resource type. If there are none, deny.
2. If any `deny` policy matches, deny.
3. If any `allow` policy matches, allow.
4. Otherwise deny with the policy's `deny_message`.

Conditions are small expression trees: a leaf is `{attr, op, ref or value}`, and groups are `all`, `any` and `not`. Operators: `eq`, `ne`, `in`, `not_in`, `is_null`, `is_not_null`, `is_true`, `is_false`. The file is validated at startup, so a malformed policy stops the app instead of failing later. Resources are turned into attribute dictionaries by `authz/resources.py`.

| Action | Allowed when |
|---|---|
| `project:view` | The user is a member of the project |
| `project:update` | The user is the project owner |
| `project:delete` | The user is the project owner |
| `project:manage_members` | The user is the project owner |
| `task:create` | The user is a member of the project |
| `task:view` | The user is a member of the task's project |
| `task:update` | The user created the task, **or** the task is assigned to the user |
| `task:delete` | The task status is Todo **and** the user is the project owner |
| `task:complete` | The task has an assignee **and** its title, description and due date are filled in |

Details worth knowing:

- **Completion is evaluated on the proposed state.** When an update sets a task to Completed, `task:complete` is checked against the task as it would be after the change. One request cannot complete a task and remove its assignee at the same time.
- **The owner is not a super user.** The project owner can update a task only if they created it or are assigned to it, exactly as the assignment states.
- **Project lists** apply the visibility rule as a query filter, so projects the user does not belong to are never loaded.
- **Permission flags** returned in responses (`can_update`, `can_delete`, `can_manage_members`, `can_create_task`) come from the same engine.

## Database design

```mermaid
erDiagram
  USERS ||--o{ PROJECTS : owns
  USERS ||--o{ PROJECT_MEMBERS : joins
  PROJECTS ||--o{ PROJECT_MEMBERS : has
  PROJECTS ||--o{ TASKS : contains
  USERS ||--o{ TASKS : creates
  USERS |o--o{ TASKS : assigned_to
```

| Table | Key columns | Notes |
|---|---|---|
| `users` | id, email (unique), full_name, hashed_password, is_active, created_at | Passwords are stored only as bcrypt hashes |
| `revoked_tokens` | jti (primary key), expires_at, revoked_at | Logout blocklist; expired rows are purged on the next logout |
| `projects` | id, name, description, status (`active` or `archived`), owner_id, created_at, updated_at | Owner FK uses RESTRICT |
| `project_members` | (project_id, user_id) composite key, joined_at | Many-to-many; owner is always a member; cascades with the project |
| `tasks` | id, project_id, title, description, status, priority, due_date, creator_id, assignee_id, completed_at, created_at, updated_at | Cascades with the project; assignee is set NULL if the user goes away |

- Statuses (`todo`, `in_progress`, `completed`) and priorities (`low`, `medium`, `high`) are stored as short strings rather than native enums, so adding a value needs no table rebuild. The application validates them.
- Indexes match the real queries: tasks by (project, status), (project, priority), (project, created_at) and (assignee, status); members by user.
- Foreign keys enforce cascades in the database, so deleting a project removes its members and tasks in one step.
- Migration files are in `backend/alembic/versions/`. Run `alembic upgrade head` to build the schema and `alembic check` to confirm the models and migration match.

## API documentation

- **Swagger UI:** http://localhost:8000/docs
- **OpenAPI file:** [`backend/docs/openapi.json`](backend/docs/openapi.json). It can be imported into Postman (Import, then choose the file) to get a full collection.

All routes are under `/api/v1` and, except register and login, need `Authorization: Bearer <token>`.

| Method and path | Purpose | Success |
|---|---|---|
| POST `/auth/register` | Create an account | 201 |
| POST `/auth/login` | Get an access token | 200 |
| POST `/auth/logout` | Revoke the current token | 200 |
| GET `/auth/me` | Current user | 200 |
| GET `/users?search=` | Find users to add or assign (2+ characters) | 200 |
| POST `/projects` | Create a project | 201 |
| GET `/projects` | List my projects (`page`, `page_size`, `search`, `status`) | 200 |
| GET `/projects/{id}` | Project detail with counts and permissions | 200 |
| PATCH `/projects/{id}` | Update name, description or status (owner) | 200 |
| DELETE `/projects/{id}` | Delete the project and its tasks (owner) | 204 |
| GET `/projects/{id}/members` | List members, owner first | 200 |
| POST `/projects/{id}/members` | Add one member by `user_id` or `email` (owner) | 201 |
| DELETE `/projects/{id}/members/{user_id}` | Remove a member (owner) | 204 |
| POST `/projects/{id}/tasks` | Create a task (member) | 201 |
| GET `/projects/{id}/tasks` | List tasks (see filters below) | 200 |
| GET `/tasks/{id}` | Task detail | 200 |
| PATCH `/tasks/{id}` | Update a task (creator or assignee) | 200 |
| DELETE `/tasks/{id}` | Delete a task (owner, status Todo) | 204 |
| GET `/dashboard/stats` | Dashboard numbers | 200 |
| GET `/health` | Liveness and database check | 200 / 503 |

**Task list query parameters:** `search` (title or description), `status`, `priority`, `assignee_id`, `sort_by` (`created_at`, `updated_at`, `due_date`, `priority`, `title`), `order` (`asc` or `desc`), `page`, `page_size` (maximum 100).

**Response format**

```json
{ "success": true, "message": "Task created", "data": { } }
```

Lists are paginated:

```json
{ "success": true, "data": { "items": [], "total": 42, "page": 1, "page_size": 10, "pages": 5 } }
```

Errors always have one shape:

```json
{ "success": false, "error": { "code": "policy_denied", "message": "Only the project owner can delete this project.", "details": null } }
```

| Status | Meaning (example codes) |
|---|---|
| 401 | Missing, invalid, expired or revoked token; wrong login (`token_expired`, `token_revoked`, `invalid_credentials`) |
| 403 | A policy denied the action (`policy_denied`) |
| 404 | Not found (`project_not_found`, `task_not_found`, `user_not_found`) |
| 409 | Conflict (`email_taken`, `already_member`) |
| 422 | Validation or business rule (`validation_error`, `assignee_not_member`, `cannot_remove_owner`) |

**Example**

```bash
# register and log in
curl -X POST http://localhost:8000/api/v1/auth/register -H "Content-Type: application/json" \
  -d '{"email":"ann@example.com","full_name":"Ann Lee","password":"Passw0rd1"}'
curl -X POST http://localhost:8000/api/v1/auth/login -H "Content-Type: application/json" \
  -d '{"email":"ann@example.com","password":"Passw0rd1"}'

# create a project, then a task in it (use the token from login)
curl -X POST http://localhost:8000/api/v1/projects -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"name":"Launch plan"}'
curl -X POST http://localhost:8000/api/v1/projects/1/tasks -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"Write release notes","priority":"high"}'
```

## Testing

```bash
cd backend && pytest               # 37 tests, in-memory SQLite, no MySQL needed
cd frontend && npm test            # 13 tests: useApi hook, form validation, theme switching
cd frontend && npm run test:live   # full UI journey against a running API (CORS must allow http://localhost:3000)
```

- **Backend:** registration, login and logout; every policy through the real API; the policy engine on its own (default deny, deny overrides, nested groups, invalid configuration); filters, search and pagination; cascades; dashboard counts.
- **Frontend:** theme switching, the `useApi` hook (URL building, empty parameters, token header, error parsing, 401 handling, 204 and network failure) and the login and registration forms. The live test registers a user, creates a project and a task, checks that a policy-denied completion is reverted, uses the board view, opens the task page and logs out.

## Assumptions made

- **"All required task information"** for completion means title, description, assignee and due date. Priority and status always have values.
- The project **owner is always a member** and cannot be removed.
- **Only the owner manages members.** The assignment does not specify this, so it is a `project:manage_members` policy.
- A task's **assignee must be a project member.** This is a data-integrity rule, not an authorization policy.
- **Active projects** are those with status `active`. **Pending tasks** are Todo plus In progress.
- Users must **register before they can be added** to a project; there are no invitations.
- Any signed-in user can **search users** by name or email to add them or assign work.
- Emails are **case-insensitive** (stored lowercased). Passwords are 8 to 72 characters with a letter and a digit.
- Due dates are **dates, not date-times.** Timestamps are stored in UTC.
- A non-member requesting a project gets **403**, not 404.
- Removing a member **unassigns** their tasks in that project.

## Trade-offs considered

- **Token in localStorage.** Simple and survives a refresh, but readable by any script if the site had an XSS bug. An httpOnly cookie is safer but needs CSRF handling.
- **No refresh tokens.** The session ends when the access token expires (60 minutes by default) and the user logs in again.
- **Logout uses a blocklist.** JWTs cannot be cancelled before they expire, so revoked IDs are stored and checked on every request, at the cost of one lookup per request.
- **YAML policies and a small custom engine** instead of a policy framework: easy to read, test and explain, but without features such as versioning or a policy UI.
- **403 instead of 404** for hidden projects is clear and simple, but it confirms the project exists.
- **No client-side data library.** Server data lives in component state through `useApi`, and pages refetch after changes. This is easy to follow, but there is no shared cache.
- **Members are loaded with each project,** which suits team-sized projects but would need paging for very large ones.
- **The board shows at most 100 tasks** (the API page limit). The list view pages through the rest.
- **Drag and drop works with mouse and touch.** The status dropdown in the list is the keyboard-accessible alternative.
- **String-backed enums** avoid altering enum types in MySQL, at the cost of enforcing allowed values in the application.
- **No rate limiting** on login or other endpoints.

## Not implemented / future work

Refresh tokens, email notifications, activity timeline, file attachments, Redis caching, background jobs, WebSocket live updates, audit-log table, integration tests against real MySQL in CI, and a GitHub Actions pipeline.
