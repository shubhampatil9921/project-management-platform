import { forwardRef, useEffect, useId } from 'react';
import { initials, priorityLabel, statusLabel } from '../utils/format';

export const cx = (...a) => a.filter(Boolean).join(' ');

/* ---------------------------------------------------------------- buttons */
export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

const VARIANTS = {
  primary: 'bg-teal-700 text-white hover:bg-teal-800',
  secondary: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  ghost: 'text-slate-600 hover:bg-slate-100',
};

export function Button({ variant = 'primary', size = 'md', loading = false, className, children, disabled, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2 text-sm',
        VARIANTS[variant],
        className
      )}
      {...rest}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------ form fields */
const fieldBase =
  'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 disabled:bg-slate-50 disabled:text-slate-500';

function Field({ label, error, hint, id, children }) {
  return (
    <div>
      {label && <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, error, hint, className, ...rest }, ref) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <input id={id} ref={ref} aria-invalid={Boolean(error)} className={cx(fieldBase, error ? 'border-red-400' : 'border-slate-300', className)} {...rest} />
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, className, rows = 4, ...rest }, ref) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <textarea id={id} ref={ref} rows={rows} aria-invalid={Boolean(error)} className={cx(fieldBase, error ? 'border-red-400' : 'border-slate-300', className)} {...rest} />
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, error, hint, className, children, ...rest }, ref) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <select id={id} ref={ref} aria-invalid={Boolean(error)} className={cx(fieldBase, error ? 'border-red-400' : 'border-slate-300', className)} {...rest}>
        {children}
      </select>
    </Field>
  );
});

/* ------------------------------------------------------------ feedback */
export function Alert({ type = 'error', children }) {
  const styles = type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-teal-200 bg-teal-50 text-teal-900';
  return <div role={type === 'error' ? 'alert' : 'status'} className={cx('rounded-lg border px-4 py-3 text-sm', styles)}>{children}</div>;
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-lg bg-slate-200', className)} />;
}

export function PageSpinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-20 text-slate-500" role="status">
      <Spinner className="h-6 w-6 text-teal-700" /> <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {message && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, children }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <h3 className="text-base font-semibold text-red-900">Something went wrong</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-red-800">{message || 'The request failed. Please try again.'}</p>
      <div className="mt-4 flex justify-center gap-2">
        {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ badges etc. */
const STATUS_STYLES = {
  todo: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-100 text-amber-800',
  completed: 'bg-teal-100 text-teal-800',
  active: 'bg-teal-100 text-teal-800',
  archived: 'bg-slate-100 text-slate-600',
};
const PRIORITY_STYLES = { low: 'bg-slate-100 text-slate-600', medium: 'bg-sky-100 text-sky-800', high: 'bg-rose-100 text-rose-800' };

export const StatusBadge = ({ status }) => (
  <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', STATUS_STYLES[status])}>
    {status === 'active' ? 'Active' : status === 'archived' ? 'Archived' : statusLabel(status)}
  </span>
);
export const PriorityBadge = ({ priority }) => (
  <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', PRIORITY_STYLES[priority])}>{priorityLabel(priority)}</span>
);

export function Avatar({ name, className = 'h-7 w-7 text-xs' }) {
  return (
    <span title={name} className={cx('inline-flex shrink-0 items-center justify-center rounded-full bg-slate-800 font-semibold text-white', className)}>
      {initials(name)}
    </span>
  );
}

export function ProgressBar({ value, max }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-teal-600" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs text-slate-500">{value} of {max} tasks done</p>
    </div>
  );
}

/* ------------------------------------------------------------ modal */
export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('w-full rounded-xl bg-white shadow-xl', wide ? 'max-w-2xl' : 'max-w-md')}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', loading, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ pagination */
export function Pagination({ page, pages, total, onPage }) {
  if (!total) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-slate-600">
      <span>Page {page} of {Math.max(pages, 1)} · {total} {total === 1 ? 'result' : 'results'}</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
