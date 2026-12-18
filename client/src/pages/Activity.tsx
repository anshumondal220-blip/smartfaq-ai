import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, RefreshCw, Search, X } from 'lucide-react';
import { btnGhost, btnPrimary, btnSecondary, cardBase, EmptyState, ErrorBanner, inputBase, Modal } from '../components/ui';
import { api } from '../lib/api';
import { cx, formatDateTime, formatMs, formatPercent, formatRelative } from '../lib/format';
import type { ActivityLog } from '../types';

type StatusFilter = 'all' | 'answered' | 'unanswered';

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'answered', label: 'Answered' },
  { value: 'unanswered', label: 'Unanswered' },
];

function sourceLabel(source: string): string {
  if (source === 'nlp') return 'Local NLP';
  if (source === 'gemini') return 'Gemini-assisted';
  return 'No match';
}

function sourceBadgeClass(source: string): string {
  if (source === 'nlp') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300';
  if (source === 'gemini') return 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300';
  return 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300';
}

export default function Activity() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useState<ActivityLog | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .activity({ limit: 100, status, search: debouncedSearch || undefined })
      .then((result) => {
        if (cancelled) return;
        setLogs(result.items);
        setTotal(result.total);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load chat activity.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, debouncedSearch, tick]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const hasFilters = search.trim() !== '' || status !== 'all';
  const clearFilters = () => {
    setSearch('');
    setStatus('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Chat activity</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Every question asked in the chat, with its answer source and status. Select a row to read the full answer.
          </p>
        </div>
        <button type="button" onClick={reload} disabled={loading} className={cx(btnSecondary, 'self-start px-3.5 py-2 sm:self-auto')}>
          <RefreshCw className={cx('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className={cx(cardBase, 'flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between')}>
        <div className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-white/10 dark:bg-white/5" role="group" aria-label="Filter by status">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              aria-pressed={status === option.value}
              className={cx(
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-sm',
                status === option.value
                  ? 'bg-white text-brand-700 shadow-sm dark:bg-brand-500/20 dark:text-brand-200'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search questions, answers, categories..."
            aria-label="Search chat activity"
            maxLength={100}
            className={cx(inputBase, 'pr-10 pl-10')}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      {loading && logs.length === 0 && !error && (
        <div className={cx(cardBase, 'space-y-3 p-5')} aria-label="Loading chat activity">
          {[0, 1, 2, 3, 4].map((item) => (
            <div key={item} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-white/5" />
          ))}
        </div>
      )}

      {!loading && !error && logs.length === 0 && (
        <div className={cardBase}>
          <EmptyState
            icon={Inbox}
            title={hasFilters ? 'No activity matches your filters' : 'No chat activity yet'}
            description={
              hasFilters
                ? 'Try a different search term or status filter.'
                : 'Questions asked in the chat will appear here with their answer source and status.'
            }
            action={
              hasFilters ? (
                <button type="button" onClick={clearFilters} className={btnSecondary}>
                  Clear filters
                </button>
              ) : (
                <Link to="/chat" className={btnPrimary}>
                  Open the chat
                </Link>
              )
            }
          />
        </div>
      )}

      {logs.length > 0 && (
        <div className={cx(cardBase, 'overflow-hidden')}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] tracking-wide text-slate-400 uppercase dark:bg-white/[0.03]">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-semibold">Time</th>
                  <th scope="col" className="px-3 py-3.5 font-semibold">Question</th>
                  <th scope="col" className="px-3 py-3.5 font-semibold">Status</th>
                  <th scope="col" className="px-3 py-3.5 font-semibold">Source</th>
                  <th scope="col" className="px-3 py-3.5 font-semibold">Category</th>
                  <th scope="col" className="px-3 py-3.5 text-right font-semibold">Confidence</th>
                  <th scope="col" className="px-3 py-3.5 text-right font-semibold">Time taken</th>
                  <th scope="col" className="px-5 py-3.5 text-right font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelected(log)}
                    className="cursor-pointer border-t border-slate-100 transition hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-5 py-3.5 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400" title={formatDateTime(log.createdAt)}>
                      {formatRelative(log.createdAt)}
                    </td>
                    <td className="max-w-[18rem] px-3 py-3.5">
                      <p className="line-clamp-1 font-medium text-slate-800 dark:text-slate-100" title={log.question}>{log.question}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-400" title={log.answer}>{log.answer}</p>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={cx(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                          log.answered
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
                        )}
                      >
                        <span className={cx('h-1.5 w-1.5 rounded-full', log.answered ? 'bg-emerald-500' : 'bg-amber-500')} aria-hidden="true" />
                        {log.answered ? 'Answered' : 'Unanswered'}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span className={cx('rounded-full px-2.5 py-1 text-[11px] font-semibold', sourceBadgeClass(log.source))}>{sourceLabel(log.source)}</span>
                    </td>
                    <td className="px-3 py-3.5 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">{log.category ?? '—'}</td>
                    <td className="px-3 py-3.5 text-right text-xs text-slate-600 tabular-nums dark:text-slate-300">{formatPercent(log.confidence * 100)}</td>
                    <td className="px-3 py-3.5 text-right text-xs whitespace-nowrap text-slate-600 tabular-nums dark:text-slate-300">{formatMs(log.processingMs)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelected(log);
                        }}
                        className={cx(btnGhost, 'px-2.5 py-1.5 text-xs')}
                        aria-label={`View details for question: ${log.question}`}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
            <span>
              Showing latest {logs.length} of {total} matching question{total === 1 ? '' : 's'}.
            </span>
            {logs.length < total && <span>Use search or status filters to find older rows.</span>}
          </div>
        </div>
      )}

      {selected && (
        <Modal
          title="Chat details"
          description={`${formatDateTime(selected.createdAt)} · session ${selected.sessionId.slice(0, 8)}`}
          onClose={() => setSelected(null)}
          size="lg"
          footer={
            <button type="button" onClick={() => setSelected(null)} className={btnSecondary}>
              Close
            </button>
          }
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                  selected.answered
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
                )}
              >
                {selected.answered ? 'Answered' : 'Unanswered'}
              </span>
              <span className={cx('rounded-full px-2.5 py-1 text-[11px] font-semibold', sourceBadgeClass(selected.source))}>{sourceLabel(selected.source)}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                {selected.category ?? 'No category'}
              </span>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Visitor question</p>
              <p className="mt-1.5 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed font-medium text-slate-800 dark:bg-white/5 dark:text-slate-100">
                {selected.question}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Assistant answer</p>
              <p className="mt-1.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-line text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200">
                {selected.answer}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-white/10">
                <dt className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Confidence</dt>
                <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{formatPercent(selected.confidence * 100)}</dd>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-white/10">
                <dt className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Time taken</dt>
                <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{formatMs(selected.processingMs)}</dd>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-white/10">
                <dt className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Matched FAQ</dt>
                <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{selected.matchedFaqId ?? 'None'}</dd>
              </div>
            </dl>
            {selected.matchedQuestion && (
              <div>
                <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Source FAQ</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{selected.matchedQuestion}</p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
