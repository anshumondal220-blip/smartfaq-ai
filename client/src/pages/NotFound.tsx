import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Logo } from '../components/Logo';
import { btnPrimary, btnSecondary } from '../components/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-12 text-center dark:bg-navy-950">
      <Logo />
      <span className="mt-10 grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="text-gradient mt-6 font-display text-6xl font-extrabold">404</p>
      <h1 className="mt-3 font-display text-2xl font-bold text-slate-900 dark:text-white">This page does not exist</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
        The link may be old, or the address may have a typo. Go back to the home page or open the chat.
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Link to="/" className={btnPrimary}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
        <Link to="/chat" className={btnSecondary}>
          Open the chat
        </Link>
      </div>
    </div>
  );
}
