import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useAutoFetch } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import { PRIORITIES, STATUSES, formatDay, isOverdue } from '../utils/format';
import KanbanBoard from './KanbanBoard';
import TaskFormModal from './TaskFormModal';
import { Alert, Avatar, Button, EmptyState, ErrorState, Input, Pagination, PriorityBadge, Select, Skeleton, cx } from './ui';

const SORTS = [
  { value: 'created_at:desc', label: 'Newest first' },
  { value: 'created_at:asc', label: 'Oldest first' },
  { value: 'due_date:asc', label: 'Due soonest' },
  { value: 'priority:desc', label: 'Highest priority' },
  { value: 'title:asc', label: 'Title A–Z' },
  { value: 'updated_at:desc', label: 'Recently updated' },
];
const BOARD_LIMIT = 100; // API max page size

export default function TasksSection({ project, members, onTasksChanged }) {
  const toast = useToast();
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [assignee, setAssignee] = useState('');
  const [sort, setSort] = useState('created_at:desc');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [boardTasks, setBoardTasks] = useState([]);

  const dSearch = useDebounce(search);
  const [sortBy, order] = sort.split(':');
  const isList = view === 'list';
  const params = {
    page: isList ? page : 1,
    page_size: isList ? 10 : BOARD_LIMIT,
    search: dSearch.trim(),
    status: isList ? status : undefined,
    priority,
    assignee_id: assignee,
    sort_by: sortBy,
    order,
  };

  const tasksApi = useApi({ url: `/projects/${project.id}/tasks` }, params);
  const createApi = useApi({ method: 'POST', url: `/projects/${project.id}/tasks` });
  const updateApi = useApi({ method: 'PATCH', url: '/tasks' });
  useAutoFetch(tasksApi, [JSON.stringify(params), project.id]);

  const result = tasksApi.data?.data;
  const items = result?.items ?? [];
  useEffect(() => { if (result) setBoardTasks(result.items); }, [result]);

  const filtersActive = Boolean(search || status || priority || assignee);
  const clearFilters = () => { setSearch(''); setStatus(''); setPriority(''); setAssignee(''); setPage(1); };
  const onFilter = (setter) => (e) => { setter(e.target.value); setPage(1); };
  const reload = () => tasksApi.makeCall();

  const createTask = async (payload) => {
    const res = await createApi.makeCall(payload);
    if (!res) { toast.error(createApi.getError()?.msg); return false; }
    toast.success('Task created');
    reload();
    onTasksChanged();
    return true;
  };

  // Used by the list's dropdown and by drag & drop. Denied changes (e.g. completing a task with no
  // assignee) come back from the policy engine as 403 and are shown as a message, then the UI reverts.
  const changeStatus = async (task, newStatus) => {
    const before = boardTasks;
    setBoardTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)));
    const res = await updateApi.makeCall({ status: newStatus }, { suffixes: [task.id] });
    if (!res) {
      setBoardTasks(before);
      toast.error(updateApi.getError()?.msg);
      return;
    }
    setBoardTasks((ts) => ts.map((t) => (t.id === task.id ? res.data : t)));
    toast.success(`Moved to ${STATUSES.find((s) => s.value === newStatus).label}`);
    if (isList) reload();
    onTasksChanged();
  };

  const loading = tasksApi.isLoading || (!tasksApi.data && !tasksApi.error);

  return (
    <section aria-labelledby="tasks-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="tasks-heading" className="text-lg font-semibold">Tasks</h2>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5" role="group" aria-label="View">
            {[['list', 'List'], ['board', 'Board']].map(([v, label]) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={cx('rounded-md px-3 py-1 text-sm font-medium', view === v ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')}
              >
                {label}
              </button>
            ))}
          </div>
          {project.permissions.can_create_task && <Button onClick={() => setShowCreate(true)}>New task</Button>}
        </div>
      </div>

      <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-1">
          <Input aria-label="Search tasks" placeholder="Search tasks…" value={search} onChange={onFilter(setSearch)} />
        </div>
        {isList && (
          <Select aria-label="Filter by status" value={status} onChange={onFilter(setStatus)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        )}
        <Select aria-label="Filter by priority" value={priority} onChange={onFilter(setPriority)}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </Select>
        <Select aria-label="Filter by assignee" value={assignee} onChange={onFilter(setAssignee)}>
          <option value="">Anyone</option>
          {members.map((m) => <option key={m.user.id} value={m.user.id}>{m.user.full_name}</option>)}
        </Select>
        <Select aria-label="Sort tasks" value={sort} onChange={onFilter(setSort)}>
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </div>

      {tasksApi.error && !result ? (
        <ErrorState message={tasksApi.error.msg} onRetry={reload} />
      ) : loading && !result ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : result.total === 0 ? (
        filtersActive ? (
          <EmptyState title="No tasks match your filters" message="Try a different search or clear the filters." action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>} />
        ) : (
          <EmptyState
            title="No tasks yet"
            message="Create the first task to start tracking work on this project."
            action={project.permissions.can_create_task && <Button onClick={() => setShowCreate(true)}>New task</Button>}
          />
        )
      ) : (
        <div className={cx(tasksApi.isLoading && 'opacity-60 transition-opacity')}>
          {tasksApi.error && <div className="mb-3"><Alert>{tasksApi.error.msg}</Alert></div>}
          {isList ? (
            <>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[40rem] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      {['Task', 'Status', 'Priority', 'Assignee', 'Due'].map((h) => <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="max-w-xs px-4 py-3">
                          <Link to={`/tasks/${t.id}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">{t.title}</Link>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Status of ${t.title}`}
                            value={t.status}
                            disabled={!t.permissions.can_update}
                            onChange={(e) => changeStatus(t, e.target.value)}
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm disabled:bg-slate-50 disabled:text-slate-500"
                          >
                            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                          </select>
                        </td>
                        <td className="px-4 py-3"><PriorityBadge priority={t.priority} /></td>
                        <td className="px-4 py-3">
                          {t.assignee ? <span className="flex items-center gap-2"><Avatar name={t.assignee.full_name} />{t.assignee.full_name}</span> : <span className="text-slate-400">Unassigned</span>}
                        </td>
                        <td className={cx('px-4 py-3', isOverdue(t.due_date, t.status) ? 'font-semibold text-red-600' : 'text-slate-600')}>{formatDay(t.due_date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={result.page} pages={result.pages} total={result.total} onPage={setPage} />
            </>
          ) : (
            <>
              <p className="mb-2 text-xs text-slate-500">Drag a card to another column to change its status.</p>
              <KanbanBoard tasks={boardTasks} onMove={changeStatus} />
              {result.total > BOARD_LIMIT && (
                <p className="mt-3 text-xs text-slate-500">Showing the first {BOARD_LIMIT} of {result.total} tasks. Use the filters or the list view to see the rest.</p>
              )}
            </>
          )}
        </div>
      )}

      {showCreate && <TaskFormModal members={members} onSubmit={createTask} onClose={() => setShowCreate(false)} />}
    </section>
  );
}
