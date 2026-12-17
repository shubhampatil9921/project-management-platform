import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApi, useAutoFetch } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import ProjectFormModal from '../components/ProjectFormModal';
import { Button, EmptyState, ErrorState, Input, Pagination, ProgressBar, Select, Skeleton, StatusBadge, cx } from '../components/ui';

export default function Projects() {
  const toast = useToast();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const dSearch = useDebounce(search);

  const params = { page, page_size: 9, search: dSearch.trim(), status };
  const listApi = useApi({ url: '/projects' }, params);
  const createApi = useApi({ method: 'POST', url: '/projects' });
  useAutoFetch(listApi, [JSON.stringify(params)]);

  const result = listApi.data?.data;
  const filtersActive = Boolean(search || status);

  const createProject = async (payload) => {
    const res = await createApi.makeCall(payload);
    if (!res) { toast.error(createApi.getError()?.msg); return false; }
    toast.success('Project created');
    navigate(`/projects/${res.data.id}`);
    return true;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-slate-500">Projects you own or have been added to.</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>New project</Button>
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_12rem]">
        <Input aria-label="Search projects" placeholder="Search projects…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </Select>
      </div>

      {listApi.error && !result ? (
        <ErrorState message={listApi.error.msg} onRetry={() => listApi.makeCall()} />
      ) : !result ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>
      ) : result.total === 0 ? (
        filtersActive ? (
          <EmptyState title="No projects match your filters" message="Try a different search term or status." action={<Button variant="secondary" onClick={() => { setSearch(''); setStatus(''); }}>Clear filters</Button>} />
        ) : (
          <EmptyState title="No projects yet" message="Create a project to start adding tasks and inviting teammates." action={<Button onClick={() => setShowCreate(true)}>New project</Button>} />
        )
      ) : (
        <>
          <div className={cx('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', listApi.isLoading && 'opacity-60 transition-opacity')}>
            {result.items.map((p) => (
              <Link key={p.id} to={`/projects/${p.id}`} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-600">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold leading-snug">{p.name}</h2>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-1 line-clamp-2 min-h-10 text-sm text-slate-500">{p.description || 'No description'}</p>
                <div className="mt-4"><ProgressBar value={p.completed_task_count} max={p.task_count} /></div>
                <p className="mt-3 text-xs text-slate-500">{p.member_count} {p.member_count === 1 ? 'member' : 'members'} · owned by {p.owner.full_name}</p>
              </Link>
            ))}
          </div>
          <Pagination page={result.page} pages={result.pages} total={result.total} onPage={setPage} />
        </>
      )}

      {showCreate && <ProjectFormModal onSubmit={createProject} onClose={() => setShowCreate(false)} />}
    </div>
  );
}
