import { Link } from 'react-router-dom';
import { useApi, useAutoFetch } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorState, ProgressBar, Skeleton, StatusBadge, cx } from '../components/ui';

function Stat({ label, value, tone = 'text-slate-900' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={cx('mt-1 text-3xl font-semibold tabular-nums', tone)}>{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const statsApi = useApi({ url: '/dashboard/stats' });
  const recentApi = useApi({ url: '/projects' }, { page_size: 5 });
  useAutoFetch(statsApi, []);
  useAutoFetch(recentApi, []);

  const s = statsApi.data?.data;
  const recent = recentApi.data?.data?.items;
  const retry = () => { statsApi.makeCall(); recentApi.makeCall(); };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hello, {user.full_name.split(' ')[0]}</h1>
        <p className="text-sm text-slate-500">Here’s where your work stands.</p>
      </div>

      {statsApi.error && !s ? (
        <ErrorState message={statsApi.error.msg} onRetry={retry} />
      ) : !s ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <Stat label="Total projects" value={s.total_projects} />
            <Stat label="Active projects" value={s.active_projects} />
            <Stat label="Total tasks" value={s.total_tasks} />
            <Stat label="Completed tasks" value={s.completed_tasks} tone="text-teal-700" />
            <Stat label="Pending tasks" value={s.pending_tasks} tone="text-amber-600" />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 md:col-span-2">
              <h2 className="text-sm font-semibold">Task progress</h2>
              {s.total_tasks === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No tasks yet. Open a project and add one.</p>
              ) : (
                <div className="mt-3">
                  <div className="flex h-3 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
                    <div className="bg-slate-400" style={{ width: `${(s.todo_tasks / s.total_tasks) * 100}%` }} />
                    <div className="bg-amber-500" style={{ width: `${(s.in_progress_tasks / s.total_tasks) * 100}%` }} />
                    <div className="bg-teal-600" style={{ width: `${(s.completed_tasks / s.total_tasks) * 100}%` }} />
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    <li><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-slate-400" />To do {s.todo_tasks}</li>
                    <li><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-500" />In progress {s.in_progress_tasks}</li>
                    <li><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-teal-600" />Completed {s.completed_tasks}</li>
                  </ul>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
              <Stat label="Assigned to you" value={s.assigned_to_me} />
              <Stat label="Overdue" value={s.overdue_tasks} tone={s.overdue_tasks ? 'text-red-600' : 'text-slate-900'} />
            </div>
          </div>
        </>
      )}

      <section aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="recent-heading" className="text-lg font-semibold">Recent projects</h2>
          <Link to="/projects" className="text-sm font-medium text-teal-700 hover:underline">View all</Link>
        </div>
        {recentApi.error && !recent ? (
          <ErrorState message={recentApi.error.msg} onRetry={() => recentApi.makeCall()} />
        ) : !recent ? (
          <Skeleton className="h-32" />
        ) : recent.length === 0 ? (
          <EmptyState title="No projects yet" message="Create your first project to start planning." action={<Link to="/projects" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">Go to projects</Link>} />
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {recent.map((p) => (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-slate-50">
                  <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                  <StatusBadge status={p.status} />
                  <div className="w-40"><ProgressBar value={p.completed_task_count} max={p.task_count} /></div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
