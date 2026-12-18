import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Avatar, Button, cx } from './ui';

const link = ({ isActive }) =>
  cx('rounded-md px-3 py-1.5 text-sm font-medium', isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-200');

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="hidden md:flex items-center gap-2 text-lg font-bold tracking-tight">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-white">✓</span>
              Taskboard
            </NavLink>
            <span className="flex md:hidden h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-white">✓</span>
            <nav className="flex gap-1" aria-label="Main">
              <NavLink to="/" end className={link}>Dashboard</NavLink>
              <NavLink to="/projects" className={link}>Projects</NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 text-sm text-slate-600 sm:flex">
              <Avatar name={user?.full_name} /> {user?.full_name}
            </span>
            <Button variant="secondary" size="sm" onClick={onLogout}>Log out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
