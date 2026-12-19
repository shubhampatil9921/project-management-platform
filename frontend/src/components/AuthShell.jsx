import { ThemeIconButton } from './ThemeToggle';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="fixed right-4 top-4"><ThemeIconButton /></div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2 text-xl font-bold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white">✓</span>
          Taskboard
        </div>
        <div className="rounded-xl border border-line bg-surface p-6 shadow-sm">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mb-5 mt-1 text-sm text-ink-3">{subtitle}</p>
          {children}
        </div>
        <p className="mt-4 text-center text-sm text-ink-2">{footer}</p>
      </div>
    </div>
  );
}
