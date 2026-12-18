import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi, useAutoFetch } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';
import MembersPanel from '../components/MembersPanel';
import ProjectFormModal from '../components/ProjectFormModal';
import TasksSection from '../components/TasksSection';
import { Button, ConfirmDialog, ErrorState, PageSpinner, ProgressBar, StatusBadge } from '../components/ui';

export default function ProjectDetails() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const projectApi = useApi({ url: `/projects/${projectId}` });
  const membersApi = useApi({ url: `/projects/${projectId}/members` });
  const updateApi = useApi({ method: 'PATCH', url: `/projects/${projectId}` });
  const deleteApi = useApi({ method: 'DELETE', url: `/projects/${projectId}` });
  useAutoFetch(projectApi, [projectId]);
  useAutoFetch(membersApi, [projectId]);

  const project = projectApi.data?.data;
  const members = membersApi.data?.data;

  const reloadProject = () => projectApi.makeCall();
  const reloadAll = () => { projectApi.makeCall(); membersApi.makeCall(); };

  const updateProject = async (payload) => {
    const res = await updateApi.makeCall(payload);
    if (!res) { toast.error(updateApi.getError()?.msg); return false; }
    toast.success('Project updated');
    reloadProject();
    return true;
  };

  const deleteProject = async () => {
    const res = await deleteApi.makeCall();
    if (!res) { toast.error(deleteApi.getError()?.msg); setShowDelete(false); return; }
    toast.success('Project deleted');
    navigate('/projects', { replace: true });
  };

  if (projectApi.error && !project) {
    return (
      <ErrorState message={projectApi.error.msg} onRetry={projectApi.error.status === 403 || projectApi.error.status === 404 ? undefined : reloadProject}>
        <Link to="/projects" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">Back to projects</Link>
      </ErrorState>
    );
  }
  if (!project || !members) return <PageSpinner label="Loading project…" />;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/projects" className="text-sm text-slate-500 hover:text-teal-700 hover:underline">← All projects</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
              <StatusBadge status={project.status} />
            </div>
            <p className="mt-1 max-w-2xl whitespace-pre-line text-sm text-slate-600">{project.description || 'No description'}</p>
            <p className="mt-2 text-xs text-slate-500">Owned by {project.owner.full_name} · created {formatDateTime(project.created_at)}</p>
          </div>
          <div className="flex gap-2">
            {project.permissions.can_update && <Button variant="secondary" onClick={() => setShowEdit(true)}>Edit</Button>}
            {project.permissions.can_delete && <Button variant="danger" onClick={() => setShowDelete(true)}>Delete</Button>}
          </div>
        </div>
        <div className="mt-4 max-w-sm"><ProgressBar value={project.completed_task_count} max={project.task_count} /></div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <TasksSection key={project.id} project={project} members={members} onTasksChanged={reloadProject} />
        </div>
        <aside className="min-w-0 lg:order-last"><MembersPanel project={project} members={members} onChanged={reloadAll} /></aside>
      </div>

      {showEdit && <ProjectFormModal project={project} onSubmit={updateProject} onClose={() => setShowEdit(false)} />}
      {showDelete && (
        <ConfirmDialog
          title="Delete project"
          message={`Delete “${project.name}” and all of its tasks? This can’t be undone.`}
          loading={deleteApi.isLoading}
          onConfirm={deleteProject}
          onClose={() => setShowDelete(false)}
        />
      )}
    </div>
  );
}
