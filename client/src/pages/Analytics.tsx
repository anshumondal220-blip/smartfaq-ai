import { useState } from 'react';
import { AlertCircle, BarChart3, BookOpen, CheckCircle2, Clock, MessagesSquare, RefreshCw } from 'lucide-react';
import { ActivityChart, CategoryBarChart, SourceDonut } from '../components/charts';
import { StatCard } from '../components/StatCard';
import { btnSecondary, cardBase, ErrorBanner } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';
import { cx, formatMs, formatNumber, formatPercent, formatRelative } from '../lib/format';
import type { AnalyticsRange } from '../types';

const RANGES: Array<{ value: AnalyticsRange; label: string; longLabel: string }> = [
  { value: '7d', label: '7 days', longLabel: 'Last 7 days' },
  { value: '30d', label: '30 days', longLabel: 'Last 30 days' },
  { value: '90d', label: '90 days', longLabel: 'Last 90 days' },
  { value: 'all', label: 'All time', longLabel: 'All time' },
];

export default function Analytics() {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const { data, loading, error, reload } = useAnalytics(range);
  const activeRange = RANGES.find((item) => item.value === range) ?? RANGES[1];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Analytics</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Understand what visitors ask, where answers come from, and which FAQs need attention.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-white/5" role="group" aria-label="Analytics date range">
            {RANGES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setRange(item.value)}
                aria-pressed={range === item.value}
                className={cx(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-sm',
                  range === item.value
                    ? 'bg-brand-gradient text-white shadow-md shadow-brand-600/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={reload} disabled={loading} className={cx(btnSecondary, 'px-3.5 py-2')}>
            <RefreshCw className={cx('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      {!data && loading && (
        <div className="space-y-6" aria-label="Loading analytics">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className={cx(cardBase, 'h-28 animate-pulse')} />
            ))}
          </div>
          <div className={cx(cardBase, 'h-80 animate-pulse')} />
          <div className="grid gap-5 lg:grid-cols-2">
            <div className={cx(cardBase, 'h-80 animate-pulse')} />
            <div className={cx(cardBase, 'h-80 animate-pulse')} />
          </div>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Questions" value={formatNumber(data.totals.questions)} hint={activeRange.longLabel} icon={MessagesSquare} tone="blue" />
            <StatCard label="Answered" value={formatNumber(data.totals.answered)} hint="Found a verified FAQ" icon={CheckCircle2} tone="emerald" />
            <StatCard label="Unanswered" value={formatNumber(data.totals.unanswered)} hint="No verified match" icon={AlertCircle} tone="amber" />
            <StatCard label="Success rate" value={formatPercent(data.totals.successRate)} hint="Answered ÷ questions" icon={BarChart3} tone="brand" />
            <StatCard label="Avg response time" value={formatMs(data.totals.avgResponseMs)} hint="Server processing time" icon={Clock} tone="brand" />
            <StatCard label="Total FAQs" value={formatNumber(data.totals.faqs)} hint={`${data.totals.categories} categories in use`} icon={BookOpen} tone="blue" />
          </div>

          <section className={cx(cardBase, 'p-5')}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Question volume</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Answered and unanswered questions per day · {activeRange.longLabel.toLowerCase()}</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-500" aria-hidden="true" />
                  Answered
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
                  Unanswered
                </span>
              </div>
            </div>
            <ActivityChart data={data.daily} />
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className={cx(cardBase, 'p-5')}>
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Questions by category</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Which FAQ categories get the most questions</p>
              </div>
              <CategoryBarChart stats={data.categoryStats} limit={8} />
            </section>
            <section className={cx(cardBase, 'p-5')}>
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Answer sources</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Answers by local NLP, Gemini assistance, or no match</p>
              </div>
              <SourceDonut sources={data.sources} />
            </section>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <section className={cx(cardBase, 'overflow-hidden')}>
              <div className="border-b border-slate-100 px-5 py-4 dark:border-white/10">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Frequent questions</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Grouped by wording, sorted by number of times asked</p>
              </div>
              {data.popularQuestions.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">No questions in this period yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-[11px] tracking-wide text-slate-400 uppercase">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-semibold">Question</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Category</th>
                        <th scope="col" className="px-3 py-3 text-right font-semibold">Asked</th>
                        <th scope="col" className="px-5 py-3 text-right font-semibold">Answered</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.popularQuestions.map((item) => (
                        <tr key={item.question} className="border-t border-slate-100 dark:border-white/5">
                          <td className="max-w-[16rem] px-5 py-3">
                            <p className="line-clamp-1 font-medium text-slate-800 dark:text-slate-100" title={item.question}>{item.question}</p>
                            <p className="mt-0.5 text-xs text-slate-400">Last asked {formatRelative(item.lastAsked)}</p>
                          </td>
                          <td className="px-3 py-3 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">{item.category ?? '—'}</td>
                          <td className="px-3 py-3 text-right font-semibold text-slate-800 tabular-nums dark:text-slate-100">{item.count}</td>
                          <td className="px-5 py-3 text-right text-xs whitespace-nowrap text-slate-500 tabular-nums dark:text-slate-400">
                            {item.answeredCount}/{item.count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={cx(cardBase, 'overflow-hidden')}>
              <div className="border-b border-slate-100 px-5 py-4 dark:border-white/10">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Unanswered questions</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Good candidates for new FAQs</p>
              </div>
              {data.unansweredQuestions.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-emerald-600 dark:text-emerald-300">No unanswered questions in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-[11px] tracking-wide text-slate-400 uppercase">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-semibold">Question</th>
                        <th scope="col" className="px-3 py-3 text-right font-semibold">Times</th>
                        <th scope="col" className="px-5 py-3 text-right font-semibold">Last asked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.unansweredQuestions.map((item) => (
                        <tr key={item.question} className="border-t border-slate-100 dark:border-white/5">
                          <td className="max-w-[18rem] px-5 py-3">
                            <p className="line-clamp-1 font-medium text-slate-800 dark:text-slate-100" title={item.question}>{item.question}</p>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">{item.count}×</span>
                          </td>
                          <td className="px-5 py-3 text-right text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">{formatRelative(item.lastAsked)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <section className={cx(cardBase, 'overflow-hidden')}>
            <div className="border-b border-slate-100 px-5 py-4 dark:border-white/10">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Category performance</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">FAQs stored and questions answered in each category</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-[11px] tracking-wide text-slate-400 uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Category</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">FAQs</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">Questions</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">Answered</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">Unanswered</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Answer rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categoryStats.map((stat) => {
                    const rate = stat.questions === 0 ? 0 : (stat.answered / stat.questions) * 100;
                    return (
                      <tr key={stat.category} className="border-t border-slate-100 dark:border-white/5">
                        <td className="px-5 py-3 font-medium whitespace-nowrap text-slate-800 dark:text-slate-100">{stat.category}</td>
                        <td className="px-3 py-3 text-right text-slate-600 tabular-nums dark:text-slate-300">{stat.faqs}</td>
                        <td className="px-3 py-3 text-right text-slate-600 tabular-nums dark:text-slate-300">{stat.questions}</td>
                        <td className="px-3 py-3 text-right text-emerald-600 tabular-nums dark:text-emerald-300">{stat.answered}</td>
                        <td className="px-3 py-3 text-right text-amber-600 tabular-nums dark:text-amber-300">{stat.unanswered}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 w-full max-w-[7rem] overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                              <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${Math.round(rate)}%` }} />
                            </div>
                            <span className="w-12 shrink-0 text-right text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                              {stat.questions === 0 ? '—' : formatPercent(rate)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
