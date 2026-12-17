import { useForm } from 'react-hook-form';
import { Button, Input, Modal, Select, Textarea } from './ui';

/** Create (no `project`) or edit (with `project`). `onSubmit(payload)` resolves to true on success. */
export default function ProjectFormModal({ project, onSubmit, onClose }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { name: project?.name ?? '', description: project?.description ?? '', status: project?.status ?? 'active' },
  });

  const submit = async (v) => {
    const payload = { name: v.name.trim(), description: v.description.trim() || null };
    if (project) payload.status = v.status;
    if (await onSubmit(payload)) onClose();
  };

  return (
    <Modal title={project ? 'Edit project' : 'New project'} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Input
          label="Name"
          autoFocus
          error={errors.name?.message}
          {...register('name', {
            validate: (v) => v.trim().length > 0 || 'Name is required',
            maxLength: { value: 120, message: 'Name must be 120 characters or fewer' },
          })}
        />
        <Textarea
          label="Description"
          hint="Optional"
          error={errors.description?.message}
          {...register('description', { maxLength: { value: 5000, message: 'Description is too long' } })}
        />
        {project && (
          <Select label="Status" {...register('status')}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </Select>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>{project ? 'Save changes' : 'Create project'}</Button>
        </div>
      </form>
    </Modal>
  );
}
