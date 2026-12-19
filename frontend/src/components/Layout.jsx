import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CloseIcon, DashboardIcon, FolderIcon, LogoutIcon, MenuIcon } from './icons';
import { ThemeSwitch } from './ThemeToggle';
import { Avatar, Button, cx } from './ui';

const NAV = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon, end: true },
  { to: '/projects', label: 'Projects', Icon: FolderIcon, end: false },
];

const navLink = ({ isActive }) =>
  cx(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand',
    isActive ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-subtle hover:text-ink'
  );

function Brand() {
  return (
    <NavLink to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white" aria-hidden="true">✓</span>
      Taskboard
    </NavLink>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false); // mobile drawer

  useEffect(() => setOpen(false), [pathname]);

  const onLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen">
      {/* Top bar: phones and tablets only */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface/90 px-4 py-3 backdrop-blur lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="sidebar"
          onClick={() => setOpen(true)}
          className="rounded-lg p-1.5 text-ink-2 hover:bg-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <MenuIcon width={22} height={22} />
        </button>
        <Brand />
      </header>

      {open && <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside
        id="sidebar"
        aria-label="Sidebar"
        className={cx(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-surface transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full max-lg:invisible'
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Brand />
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-ink-3 hover:bg-subtle lg:hidden"
          >
            <CloseIcon />
          </button>
        </div>

        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {NAV.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navLink}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="shrink-0 space-y-3 border-t border-line p-4">
          <ThemeSwitch />
          <div className="flex items-center gap-3">
            <Avatar name={user?.full_name} className="h-9 w-9 text-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{user?.full_name}</p>
              <p className="truncate text-xs text-ink-3">{user?.email}</p>
            </div>
          </div>
          <Button variant="secondary" className="w-full" onClick={onLogout}>
            <LogoutIcon width={16} height={16} />
            Log out
          </Button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
