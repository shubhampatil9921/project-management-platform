# Taskboard (frontend)

React (JavaScript) + Vite + Tailwind. All API calls go through the axios-based `useApi` hook.

```bash
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:8000/api/v1
npm install
npm run dev                 # http://localhost:5173
npm test                    # unit tests (useApi hook, form validation)
npm run test:live           # full UI flow against a running backend
```

## Structure
```
src/
  hooks/useApi.js        axios hook: { data, isLoading, error, status, makeCall, getError }
  context/               AuthContext (JWT in localStorage, session restore, 401 sign-out), ToastContext
  components/            ui kit, Layout, route guards, forms, MembersPanel, TasksSection, KanbanBoard
  pages/                 Login, Register, Dashboard, Projects, ProjectDetails, TaskDetails, NotFound
```

## Notes
- Permissions come from the API (`permissions.can_update`, `can_delete`, ...), so the UI never re-implements policy rules.
- Drag & drop (dnd-kit) on the board changes task status; denied moves (policy) revert and show the backend message.
  The list view's status dropdown is the keyboard-accessible alternative.
