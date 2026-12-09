import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  LayoutGrid,
  Library as LibraryIcon,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../api/client.js';
import { homeFor, useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../lib/cn.js';
import Logo from '../ui/Logo.jsx';

const linkClass = ({ isActive }) =>
  cn(
    'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition',
    isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-brand-soft/60 hover:text-ink',
  );

const initialsOf = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'Q';

export default function HostNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get('/health'),
    refetchInterval: 30_000,
    retry: 0,
    staleTime: 20_000,
  });

  const links =
    user?.role === 'ADMIN'
      ? [
          { to: '/admin', label: 'Admin', icon: ShieldCheck },
          { to: '/library', label: 'Library', icon: LibraryIcon },
        ]
      : [
          { to: '/host/quizzes', label: 'My quizzes', icon: LayoutGrid },
          { to: '/host/reports', label: 'Reports', icon: BarChart3 },
          { to: '/library', label: 'Library', icon: LibraryIcon },
        ];

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out');
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Logo to={homeFor(user)} />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={linkClass}>
                <link.icon className="h-4 w-4" aria-hidden="true" />
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {health?.db === 'memory' ? (
            <span
              className="hidden rounded-full bg-[#FFF4CC] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#7A5A00] sm:inline-flex"
              title="The server is using an in-memory database. Data resets on restart."
            >
              Demo data
            </span>
          ) : null}

          <div className="hidden items-center gap-3 md:flex">
            <div className="flex items-center gap-2.5 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-3">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-xs font-bold text-white">
                {initialsOf(user?.name)}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-ink">{user?.name}</p>
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  {user?.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="grid h-10 w-10 place-items-center rounded-xl border border-line text-muted transition hover:border-answer-red/40 hover:bg-answer-red/5 hover:text-answer-red"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-line text-ink md:hidden"
            aria-expanded={open}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="absolute inset-x-0 top-full border-b border-line bg-white p-4 shadow-card md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className={linkClass}
              >
                <link.icon className="h-4 w-4" aria-hidden="true" />
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-xs font-bold text-white">
                {initialsOf(user?.name)}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-ink">{user?.name}</p>
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  {user?.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-answer-red hover:bg-answer-red/5"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
