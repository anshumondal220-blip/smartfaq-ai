import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '../../components/Logo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { btnPrimary, inputBase, labelBase, Spinner } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../lib/api';
import { cx } from '../../lib/format';

const HIGHLIGHTS: Array<{ icon: LucideIcon; title: string; text: string }> = [
  {
    icon: BookOpen,
    title: 'Manage your FAQ knowledge base',
    text: 'Add, edit, delete, search, and filter FAQs. Import or export content as CSV.',
  },
  {
    icon: BarChart3,
    title: 'See what visitors really ask',
    text: 'Popular questions, unanswered gaps, success rate, and category trends in clear charts.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Tune matching with confidence',
    text: 'Set the confidence threshold and watch local NLP and Gemini work together.',
  },
];

export default function AdminLogin() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { status, login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as { from?: string } | null;
  const destination = state?.from && state.from.startsWith('/admin') && state.from !== '/admin/login' ? state.from : '/admin';

  if (status === 'authenticated') return <Navigate to={destination} replace />;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await login(password);
      toast('Welcome back. You are signed in as admin.', 'success');
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in right now. Check the server and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-dvh bg-slate-50 lg:grid-cols-[1.05fr_1fr] dark:bg-navy-950">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 text-white lg:flex xl:p-14">
        <div className="pointer-events-none absolute -top-24 -left-20 h-96 w-96 rounded-full bg-brand-500/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-blue-500/30 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <Logo light />
        </div>
        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-brand-100">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Admin dashboard
          </span>
          <h2 className="mt-5 font-display text-4xl leading-tight font-extrabold tracking-tight xl:text-5xl">
            Keep every answer <span className="text-brand-200">verified.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-brand-100/80">
            Your FAQs are the single source of truth. Use the dashboard to keep them sharp and see how the assistant
            performs.
          </p>
          <ul className="mt-9 space-y-5">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-brand-100">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-brand-100/70">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-brand-100/60">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Protected by signed admin tokens, rate limits, and input validation.
        </p>
      </aside>

      {/* Form panel */}
      <div className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to site
          </Link>
          <div className="flex items-center gap-3">
            <span className="lg:hidden">
              <Logo />
            </span>
            <ThemeToggle />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
          <div className="w-full max-w-md">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <LockKeyhole className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Admin sign in</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Enter the admin password to manage FAQs, view analytics, and change matching settings.
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate={false}>
              <div>
                <label htmlFor="admin-password" className={labelBase}>
                  Admin password
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your admin password"
                    autoComplete="current-password"
                    autoFocus
                    required
                    maxLength={200}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'login-error' : undefined}
                    className={cx(inputBase, 'py-3 pr-12 pl-10')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  id="login-error"
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-relaxed text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
                >
                  {error}
                </div>
              )}

              <button type="submit" disabled={submitting || !password} className={cx(btnPrimary, 'w-full py-3 text-base')}>
                {submitting ? (
                  <>
                    <Spinner />
                    Signing in...
                  </>
                ) : (
                  'Sign in'
                )}
              </button>
            </form>

            <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-4 text-xs leading-relaxed text-slate-500 shadow-sm dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-200">Where is the password?</p>
              <p className="mt-1">
                Use the <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-white/10 dark:text-slate-200">ADMIN_PASSWORD</code>{' '}
                value from <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-white/10 dark:text-slate-200">server/.env</code>. If no password is set, the server prints a temporary one in its log at startup.
              </p>
            </div>

            <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Just want to ask a question?{' '}
              <Link to="/chat" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                Open the chat
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
