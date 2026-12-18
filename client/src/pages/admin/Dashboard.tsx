import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  MessagesSquare,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { ActivityChart, CategoryBarChart, SourceDonut } from '../../components/charts';
import { StatCard } from '../../components/StatCard';
import { btnGhost, btnPrimary, btnSecondary, cardBase, EmptyState, ErrorBanner } from '../../components/ui';
import { useAnalytics } from '../../hooks/useAnalytics';
import { cx, formatMs, formatNumber, formatPercent, formatRelative } from '../../lib/format';

function sourceLabel(source: string): string {
  if (source === 'nlp') return 'Local NLP';
  if (source === 'gemini') return 'Gemini-assisted';
  return 'No match';
}

export default function Dashboard() {
  const { data, loading, error, reload } = useAnalytics('30d');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Welcome back</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Here is how your knowledge base and chat assistant are doing over the last 30 days.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={reload} disabled={loading} className={cx(btnSecondary, 'px-3.5 py-2')}>
            <RefreshCw className={cx('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" />
            Refresh
          </button>
          <Link to="/admin/faqs?new=1" className={cx(btnPrimary, 'px-3.5 py-2')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add FAQ
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      {!data && loading && (
        <div className="space-y-6" aria-label="Loading dashboard">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className={cx(cardBase, 'h-28 animate-pulse')} />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className={cx(cardBase, 'h-80 animate-pulse lg:col-span-2')} />
            <div className={cx(cardBase, 'h-80 animate-pulse')} />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className={cx(cardBase, 'h-72 animate-pulse lg:col-span-2')} />
            <div className={cx(cardBase, 'h-72 animate-pulse')} />
          </div>
        </div>
      )}

      {!data && !loading && !error && (
        <div className={cardBase}>
          <EmptyState
            icon={MessagesSquare}
            title="No analytics yet"
            description="Reload the page to try again. If the problem continues, check that the API server is running."
            action={
              <button type="button" onClick={reload} className={btnPrimary}>
                Reload analytics
              </button>
            }
          />
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard label="Total FAQs" value={formatNumber(data.totals.faqs)} hint={`${data.totals.categories} categories in use`} icon={BookOpen} tone="brand" />
            <StatCard label="Questions asked" value={formatNumber(data.totals.questions)} hint="Last 30 days" icon={MessagesSquare} tone="blue" />
            <StatCard label="Answered" value={formatNumber(data.totals.answered)} hint={`${formatPercent(data.totals.successRate)} success rate`} icon={CheckCircle2} tone="emerald" />
            <StatCard label="Unanswered" value={formatNumber(data.totals.unanswered)} hint="No verified FAQ match" icon={AlertCircle} tone="amber" />
            <StatCard label="Avg response time" value={formatMs(data.totals.avgResponseMs)} hint="Server processing time" icon={Clock} tone="brand" />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className={cx(cardBase, 'p-5 lg:col-span-2')}>
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Questions over time</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Answered and unanswered questions per day, last 30 days</p>
              </div>
              <ActivityChart data={data.daily} />
            </section>
            <section className={cx(cardBase, 'p-5')}>
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">How answers were found</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Local NLP, Gemini-assisted, or no match</p>
              </div>
              <SourceDonut sources={data.sources} />
            </section>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className={cx(cardBase, 'p-5 lg:col-span-2')}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Popular questions</h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">What visitors ask most in the last 30 days</p>
                </div>
                <Link to="/admin/analytics" className={cx(btnGhost, 'shrink-0 px-2.5 text-xs')}>
                  View analytics
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              {data.popularQuestions.length === 0 ? (
                <p className="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                  No questions yet.{' '}
                  <Link to="/chat" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    Open the chat
                  </Link>{' '}
                  and ask the first one.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-white/5">
                  {data.popularQuestions.slice(0, 6).map((item, index) => (
                    <li key={item.question} className="flex items-center gap-3 py-3">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium text-slate-800 dark:text-slate-100" title={item.question}>
                          {item.question}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.category ?? 'Uncategorized'} · last asked {formatRelative(item.lastAsked)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        {item.count}×
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={cx(cardBase, 'p-5')}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Recent activity</h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Latest chat questions</p>
                </div>
                <Link to="/admin/activity" className={cx(btnGhost, 'shrink-0 px-2.5 text-xs')}>
                  View all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              {data.recentActivity.length === 0 ? (
                <p className="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                  Activity will appear here after the first chat.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-white/5">
                  {data.recentActivity.slice(0, 6).map((item) => (
                    <li key={item.id} className="flex items-start gap-3 py-3">
                      <span
                        className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', item.answered ? 'bg-emerald-500' : 'bg-amber-500')}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium text-slate-800 dark:text-slate-100" title={item.question}>
                          {item.question}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.answered ? 'Answered' : 'Unanswered'} · {sourceLabel(item.source)} · {formatRelative(item.createdAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className={cx(cardBase, 'p-5')}>
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Questions by category</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Questions answered from each FAQ category</p>
              </div>
              <CategoryBarChart stats={data.categoryStats} limit={8} />
            </section>

            <section className={cx(cardBase, 'p-5')}>
              <div className="mb-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Knowledge gaps</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Unanswered questions to turn into new FAQs</p>
              </div>
              {data.unansweredQuestions.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-emerald-200 bg-emerald-50/60 px-4 py-8 text-center text-sm text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                  No unanswered questions in this period. Every question found a verified answer.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/5">
                  {data.unansweredQuestions.slice(0, 5).map((item) => (
                    <li key={item.question} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium text-slate-800 dark:text-slate-100" title={item.question}>
                          {item.question}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Last asked {formatRelative(item.lastAsked)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                          {item.count}×
                        </span>
                        <Link
                          to="/admin/faqs?new=1"
                          className={cx(btnGhost, 'px-2 py-1.5 text-xs')}
                          aria-label={`Add a FAQ for: ${item.question}`}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
