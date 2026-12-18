import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cx } from '../lib/format';

interface LogoProps {
  to?: string;
  /** Use light text for dark or gradient backgrounds. */
  light?: boolean;
  compact?: boolean;
  className?: string;
}

export function Logo({ to = '/', light = false, compact = false, className }: LogoProps) {
  return (
    <Link
      to={to}
      aria-label="SmartFAQ AI home"
      className={cx('group inline-flex shrink-0 items-center gap-2.5', className)}
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-gradient text-white shadow-lg shadow-brand-600/30 transition duration-300 group-hover:scale-105 group-hover:shadow-brand-500/40">
        <Sparkles className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
      </span>
      {!compact && (
        <span
          className={cx(
            'font-display text-lg font-extrabold tracking-tight',
            light ? 'text-white' : 'text-slate-900 dark:text-white',
          )}
        >
          SmartFAQ
          <span className={light ? 'ml-1 text-brand-200' : 'text-gradient ml-1'}>AI</span>
        </span>
      )}
    </Link>
  );
}
