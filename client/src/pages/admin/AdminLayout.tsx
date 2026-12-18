import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Settings as SettingsIcon,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '../../components/Logo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { btnGhost } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { cx } from '../../lib/format';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/faqs', label: 'FAQs', icon: BookOpen },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/activity', label: 'Activity', icon: MessagesSquare },
  { to: '/admin/settings', label: 'Settings', icon: SettingsIcon },
];

const PAGE_TITLES: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/faqs': 'FAQ manager',
  '/admin/analytics': 'Analytics',
  '/admin/activity': 'Chat activity',
  '/admin/settings': 'Settings',
};

export default function AdminLayout() {
  const { logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const title = PAGE_TITLES[location.pathname] ?? 'Admin';

  const handleLogout = () => {
    logout();
    toast('You have been signed out.', 'info');
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-navy-950">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200/80 bg-white lg:flex dark:border-white/10 dark:bg-navy-900">
        <div className="flex h-16 items-center px-5">
          <Logo to="/admin" />
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
                  isActive
                    ? 'bg-brand-50 text-brand-700 shadow-sm dark:bg-brand-500/15 dark:text-brand-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white',
                )
              }
            >
              <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-slate-100 px-3 py-4 dark:border-white/10">
          <Link to="/chat" className={cx(btnGhost, 'w-full justify-start')}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Open chat
          </Link>
          <button type="button" onClick={handleLogout} className={cx(btnGhost, 'w-full justify-start')}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
          <p className="px-3 pt-2 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
            Signed in as admin. Your session expires after 8 hours.
          </p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-navy-950/85">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span className="lg:hidden">
                <Logo compact to="/admin" />
              </span>
              <h1 className="truncate font-display text-base font-bold text-slate-900 sm:text-lg dark:text-white">{title}</h1>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link to="/chat" className={cx(btnGhost, 'hidden px-3 sm:inline-flex')}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Open chat
              </Link>
              <ThemeToggle />
              <button type="button" onClick={handleLogout} className={cx(btnGhost, 'px-2.5 lg:hidden')} aria-label="Sign out" title="Sign out">
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-slate-100 px-4 py-2 lg:hidden dark:border-white/10" aria-label="Admin navigation mobile">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cx(
                    'flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition',
                    isActive
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5',
                  )
                }
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
