import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-white/10 dark:bg-navy-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Verified answers from your own FAQ knowledge base. Local NLP first. Google Gemini when a question needs more help.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a className="transition hover:text-brand-600 dark:hover:text-brand-300" href="/#features">
            Features
          </a>
          <a className="transition hover:text-brand-600 dark:hover:text-brand-300" href="/#how-it-works">
            How it works
          </a>
          <Link className="transition hover:text-brand-600 dark:hover:text-brand-300" to="/chat">
            Chat
          </Link>
          <Link className="transition hover:text-brand-600 dark:hover:text-brand-300" to="/admin/login">
            Admin
          </Link>
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-5 text-center text-xs text-slate-400 sm:px-6 dark:border-white/5 dark:text-slate-500">
        © {new Date().getFullYear()} SmartFAQ AI. Built with React, Node.js, local NLP, and Google Gemini.
      </div>
    </footer>
  );
}
