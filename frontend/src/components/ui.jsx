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
  secondary: 'bg-surface text-ink-2 border border-line-strong hover:bg-sunken',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  ghost: 'text-ink-2 hover:bg-subtle',
};

export function Button({ variant = 'primary', size = 'md', loading = false, className, children, disabled, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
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
  'block w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-4 focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:bg-sunken disabled:text-ink-3';

function Field({ label, error, hint, id, children }) {
  return (
    <div>
      {label && <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink-2">{label}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, error, hint, className, ...rest }, ref) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <input id={id} ref={ref} aria-invalid={Boolean(error)} className={cx(fieldBase, error ? 'border-red-400' : 'border-line-strong', className)} {...rest} />
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, className, rows = 4, ...rest }, ref) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <textarea id={id} ref={ref} rows={rows} aria-invalid={Boolean(error)} className={cx(fieldBase, error ? 'border-red-400' : 'border-line-strong', className)} {...rest} />
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, error, hint, className, children, ...rest }, ref) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <select id={id} ref={ref} aria-invalid={Boolean(error)} className={cx(fieldBase, error ? 'border-red-400' : 'border-line-strong', className)} {...rest}>
        {children}
      </select>
    </Field>
  );
});

/* ------------------------------------------------------------ feedback */
export function Alert({ type = 'error', children }) {
  const styles = type === 'error' ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300' : 'border-brand/30 bg-brand-soft text-ink';
  return <div role={type === 'error' ? 'alert' : 'status'} className={cx('rounded-lg border px-4 py-3 text-sm', styles)}>{children}</div>;
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-lg bg-track', className)} />;
}

export function PageSpinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-20 text-ink-3" role="status">
      <Spinner className="h-6 w-6 text-brand" /> <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {message && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-3">{message}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, children }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-6 py-10 dark:border-red-500/30 dark:bg-red-500/10 text-center">
      <h3 className="text-base font-semibold text-red-900 dark:text-red-200">Something went wrong</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-red-800 dark:text-red-300">{message || 'The request failed. Please try again.'}</p>
      <div className="mt-4 flex justify-center gap-2">
        {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ badges etc. */
const STATUS_STYLES = {
  todo: 'bg-subtle text-ink-2',
  in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  completed: 'bg-brand-soft text-brand',
  active: 'bg-brand-soft text-brand',
  archived: 'bg-subtle text-ink-2',
};
const PRIORITY_STYLES = { low: 'bg-subtle text-ink-2', medium: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300', high: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300' };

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
    <span title={name} className={cx('inline-flex shrink-0 items-center justify-center rounded-full bg-ink font-semibold text-surface', className)}>
      {initials(name)}
    </span>
  );
}

export function ProgressBar({ value, max }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-teal-600" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs text-ink-3">{value} of {max} tasks done</p>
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
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('w-full rounded-xl bg-surface shadow-xl', wide ? 'max-w-2xl' : 'max-w-md')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-ink-3 hover:bg-subtle">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', loading, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-ink-2">{message}</p>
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
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-ink-2">
      <span>Page {page} of {Math.max(pages, 1)} · {total} {total === 1 ? 'result' : 'results'}</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
