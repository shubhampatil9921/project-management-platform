import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi, useAutoFetch } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { STATUSES, formatDateTime, formatDay, isOverdue } from '../utils/format';
import TaskFormModal from '../components/TaskFormModal';
import { Avatar, Button, ConfirmDialog, ErrorState, PageSpinner, PriorityBadge, StatusBadge, cx } from '../components/ui';

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

export default function TaskDetails() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const taskApi = useApi({ url: `/tasks/${taskId}` });
  const task = taskApi.data?.data;
  const projectApi = useApi({ url: `/projects/${task?.project_id}` });
  const membersApi = useApi({ url: `/projects/${task?.project_id}/members` });
  const updateApi = useApi({ method: 'PATCH', url: `/tasks/${taskId}` });
  const deleteApi = useApi({ method: 'DELETE', url: `/tasks/${taskId}` });

  useAutoFetch(taskApi, [taskId]);
  useAutoFetch(projectApi, [task?.project_id], Boolean(task));
  useAutoFetch(membersApi, [task?.project_id], Boolean(task));

  const project = projectApi.data?.data;
  const members = membersApi.data?.data ?? [];

  const save = async (payload) => {
    const res = await updateApi.makeCall(payload);
    if (!res) { toast.error(updateApi.getError()?.msg); return false; }
    toast.success('Task updated');
    taskApi.makeCall();
    return true;
  };

  const changeStatus = async (e) => {
    if (await save({ status: e.target.value })) return;
    taskApi.makeCall(); // refetch so the dropdown snaps back to the real status
  };

  const remove = async () => {
    const res = await deleteApi.makeCall();
    if (!res) { toast.error(deleteApi.getError()?.msg); setShowDelete(false); return; }
    toast.success('Task deleted');
    navigate(`/projects/${task.project_id}`, { replace: true });
  };

  if (taskApi.error && !task) {
    return (
      <ErrorState message={taskApi.error.msg} onRetry={[403, 404].includes(taskApi.error.status) ? undefined : () => taskApi.makeCall()}>
        <Link to="/projects" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">Back to projects</Link>
      </ErrorState>
    );
  }
  if (!task) return <PageSpinner label="Loading task…" />;

  const overdue = isOverdue(task.due_date, task.status);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={`/projects/${task.project_id}`} className="text-sm text-slate-500 hover:text-teal-700 hover:underline">
        ← {project ? project.name : 'Back to project'}
      </Link>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 text-2xl font-bold tracking-tight">{task.title}</h1>
          <div className="flex gap-2">
            {task.permissions.can_update && <Button variant="secondary" onClick={() => setShowEdit(true)} disabled={!members.length}>Edit</Button>}
            <Button
              variant="danger"
              disabled={!task.permissions.can_delete}
              onClick={() => setShowDelete(true)}
              title={task.permissions.can_delete ? undefined : 'You can’t delete this task under the project’s access policy'}
            >
              Delete
            </Button>
          </div>
        </div>

        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          <Detail label="Status">
            {task.permissions.can_update ? (
              <select
                aria-label="Change status"
                value={task.status}
                onChange={changeStatus}
                disabled={updateApi.isLoading}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
              >
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            ) : (
              <StatusBadge status={task.status} />
            )}
          </Detail>
          <Detail label="Priority"><PriorityBadge priority={task.priority} /></Detail>
          <Detail label="Assignee">
            {task.assignee ? <span className="flex items-center gap-2"><Avatar name={task.assignee.full_name} />{task.assignee.full_name}</span> : <span className="text-slate-400">Unassigned</span>}
          </Detail>
          <Detail label="Created by">
            <span className="flex items-center gap-2"><Avatar name={task.creator.full_name} />{task.creator.full_name}</span>
          </Detail>
          <Detail label="Due date"><span className={cx(overdue && 'font-semibold text-red-600')}>{formatDay(task.due_date)}{overdue && ' (overdue)'}</span></Detail>
          <Detail label="Completed">{formatDateTime(task.completed_at)}</Detail>
          <Detail label="Created">{formatDateTime(task.created_at)}</Detail>
          <Detail label="Last updated">{formatDateTime(task.updated_at)}</Detail>
        </dl>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <h2 className="text-xs font-medium text-slate-500">Description</h2>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{task.description || 'No description yet.'}</p>
        </div>
      </div>

      {showEdit && <TaskFormModal task={task} members={members} onSubmit={save} onClose={() => setShowEdit(false)} />}
      {showDelete && (
        <ConfirmDialog title="Delete task" message={`Delete “${task.title}”? This can’t be undone.`} loading={deleteApi.isLoading} onConfirm={remove} onClose={() => setShowDelete(false)} />
      )}
    </div>
  );
}
