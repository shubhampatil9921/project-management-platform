import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import { Avatar, Button, ConfirmDialog, Input } from './ui';

export default function MembersPanel({ project, members, onChanged }) {
  const toast = useToast();
  const canManage = project.permissions.can_manage_members;

  const [query, setQuery] = useState('');
  const debounced = useDebounce(query.trim());
  const [toRemove, setToRemove] = useState(null);

  const usersApi = useApi({ url: '/users' });
  const addApi = useApi({ method: 'POST', url: `/projects/${project.id}/members` });
  const removeApi = useApi({ method: 'DELETE', url: `/projects/${project.id}/members` });

  useEffect(() => {
    if (!canManage || debounced.length < 2) return undefined;
    const c = new AbortController();
    usersApi.makeCall(undefined, { params: { search: debounced }, signal: c.signal });
    return () => c.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, canManage]);

  const memberIds = new Set(members.map((m) => m.user.id));
  const results = debounced.length >= 2 ? (usersApi.data?.data ?? []).filter((u) => !memberIds.has(u.id)) : [];

  const add = async (user) => {
    const res = await addApi.makeCall({ user_id: user.id });
    if (!res) return toast.error(addApi.getError()?.msg);
    toast.success(`${user.full_name} added to the project`);
    setQuery('');
    onChanged();
  };

  const remove = async () => {
    const res = await removeApi.makeCall(undefined, { suffixes: [toRemove.user.id] });
    if (!res) toast.error(removeApi.getError()?.msg);
    else {
      toast.success(`${toRemove.user.full_name} removed`);
      onChanged();
    }
    setToRemove(null);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5" aria-labelledby="members-heading">
      <h2 id="members-heading" className="text-base font-semibold">Members <span className="text-slate-400">({members.length})</span></h2>

      <ul className="mt-3 divide-y divide-slate-100">
        {members.map((m) => (
          <li key={m.user.id} className="flex items-center justify-between gap-2 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Avatar name={m.user.full_name} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{m.user.full_name}</p>
                <p className="truncate text-xs text-slate-500">{m.user.email}</p>
              </div>
            </div>
            {m.is_owner ? (
              <span className="rounded-full bg-slate-900 px-2 py-0.5 text-xs font-medium text-white">Owner</span>
            ) : (
              canManage && (
                <Button variant="ghost" size="sm" aria-label={`Remove ${m.user.full_name}`} onClick={() => setToRemove(m)}>Remove</Button>
              )
            )}
          </li>
        ))}
      </ul>

      {canManage && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <Input label="Add a member" placeholder="Search by name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
          {debounced.length >= 2 && !usersApi.isLoading && results.length === 0 && (
            <p className="mt-2 text-xs text-slate-500">No matching users to add.</p>
          )}
          {results.length > 0 && (
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {results.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{u.full_name}</p>
                    <p className="truncate text-xs text-slate-500">{u.email}</p>
                  </div>
                  <Button size="sm" loading={addApi.isLoading} onClick={() => add(u)}>Add</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {toRemove && (
        <ConfirmDialog
          title="Remove member"
          message={`Remove ${toRemove.user.full_name} from this project? Tasks assigned to them will become unassigned.`}
          confirmLabel="Remove"
          loading={removeApi.isLoading}
          onConfirm={remove}
          onClose={() => setToRemove(null)}
        />
      )}
    </section>
  );
}
