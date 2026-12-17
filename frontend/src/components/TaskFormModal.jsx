import { useForm } from 'react-hook-form';
import { PRIORITIES, STATUSES } from '../utils/format';
import { Button, Input, Modal, Select, Textarea } from './ui';

/** Create (no `task`) or edit (with `task`). `members` = [{ user: {id, full_name} }]. */
export default function TaskFormModal({ task, members, onSubmit, onClose }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      assignee_id: task?.assignee ? String(task.assignee.id) : '',
      priority: task?.priority ?? 'medium',
      status: task?.status ?? 'todo',
      due_date: task?.due_date ?? '',
    },
  });

  const submit = async (v) => {
    const ok = await onSubmit({
      title: v.title.trim(),
      description: v.description.trim() || null,
      assignee_id: v.assignee_id ? Number(v.assignee_id) : null,
      priority: v.priority,
      status: v.status,
      due_date: v.due_date || null,
    });
    if (ok) onClose();
  };

  return (
    <Modal title={task ? 'Edit task' : 'New task'} onClose={onClose} wide>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Input
          label="Title"
          autoFocus
          error={errors.title?.message}
          {...register('title', {
            validate: (v) => v.trim().length > 0 || 'Title is required',
            maxLength: { value: 200, message: 'Title must be 200 characters or fewer' },
          })}
        />
        <Textarea
          label="Description"
          hint="Required before a task can be marked completed"
          error={errors.description?.message}
          {...register('description', { maxLength: { value: 10000, message: 'Description is too long' } })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Assignee" hint="Required before a task can be marked completed" {...register('assignee_id')}>
            <option value="">Unassigned</option>
            {members.map((m) => <option key={m.user.id} value={m.user.id}>{m.user.full_name}</option>)}
          </Select>
          <Input label="Due date" type="date" hint="Required before a task can be marked completed" {...register('due_date')} />
          <Select label="Priority" {...register('priority')}>
            {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </Select>
          <Select label="Status" {...register('status')}>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>{task ? 'Save changes' : 'Create task'}</Button>
        </div>
      </form>
    </Modal>
  );
}
