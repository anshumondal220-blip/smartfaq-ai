import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { btnPrimary, btnSecondary, cardBase, ErrorBanner, Spinner } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { cx } from '../../lib/format';
import type { AdminSettings } from '../../types';

const PRESETS: Array<{ label: string; value: number; hint: string }> = [
  { label: 'More answers', value: 0.35, hint: 'Answers more questions locally' },
  { label: 'Balanced', value: 0.45, hint: 'Recommended default' },
  { label: 'Strict', value: 0.6, hint: 'Only strong local matches' },
];

const PIPELINE_STEPS = [
  'Clean and tokenize the question, remove stop words, and keep the important terms.',
  'Score every FAQ with TF-IDF, cosine similarity, fuzzy matching, synonym concepts, and keyword hits.',
  'If the top score reaches the threshold, reply with that verified FAQ answer right away.',
  'If the score is weak and Gemini is on, Gemini picks one of the top candidates and must cite its FAQ id. Otherwise you get a clear no-match message.',
];

export default function Settings() {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [threshold, setThreshold] = useState(0.45);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .settings()
      .then((result) => {
        if (cancelled) return;
        setSettings(result);
        setThreshold(result.confidenceThreshold);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load settings.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const dirty = settings !== null && Math.abs(threshold - settings.confidenceThreshold) > 0.0001;

  const handleSave = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    try {
      const updated = await api.updateSettings(threshold);
      setSettings(updated);
      setThreshold(updated.confidenceThreshold);
      toast('Settings saved. New questions use the updated threshold.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save settings. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Settings</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tune how the matching engine decides between a local answer, Gemini assistance, and a no-match reply.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setTick((value) => value + 1)} />}

      {loading && !settings && !error && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]" aria-label="Loading settings">
          <div className={cx(cardBase, 'h-96 animate-pulse')} />
          <div className="space-y-6">
            <div className={cx(cardBase, 'h-44 animate-pulse')} />
            <div className={cx(cardBase, 'h-44 animate-pulse')} />
          </div>
        </div>
      )}

      {settings && (
        <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-6">
            <section className={cx(cardBase, 'p-5 sm:p-6')}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Matching confidence</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    Set the minimum local score for an instant answer. A higher value means fewer local answers and more
                    caution.
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="confidence-threshold" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Confidence threshold
                  </label>
                  <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold text-brand-700 shadow-sm dark:bg-navy-900 dark:text-brand-300">
                    {threshold.toFixed(2)}
                  </span>
                </div>
                <input
                  id="confidence-threshold"
                  type="range"
                  min={0.2}
                  max={0.9}
                  step={0.05}
                  value={threshold}
                  onChange={(event) => setThreshold(Number(event.target.value))}
                  className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-gradient-to-r from-brand-500 to-blue-500 accent-brand-600"
                  aria-valuemin={0.2}
                  aria-valuemax={0.9}
                  aria-valuenow={threshold}
                  aria-valuetext={threshold.toFixed(2)}
                />
                <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-400">
                  <span>0.20 · more answers</span>
                  <span>0.45 · balanced</span>
                  <span>0.90 · stricter</span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setThreshold(preset.value)}
                    title={preset.hint}
                    aria-pressed={Math.abs(threshold - preset.value) < 0.0001}
                    className={cx(
                      'rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
                      Math.abs(threshold - preset.value) < 0.0001
                        ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-400/40 dark:bg-brand-500/15 dark:text-brand-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-brand-400/40 dark:hover:text-brand-200',
                    )}
                  >
                    {preset.label} · {preset.value.toFixed(2)}
                  </button>
                ))}
              </div>

              <p className="mt-4 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs leading-relaxed text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                Local matches at or above this score are answered instantly. With Gemini on, matches between this score and
                the Gemini assist level (<code className="font-mono">GEMINI_ASSIST_THRESHOLD</code>, default 0.70) are
                checked by Gemini first. If Gemini is off, any match at or above this score is used locally. If nothing
                passes, the visitor gets a clear no-match message with the support email.
              </p>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
                <button type="button" onClick={() => void handleSave()} disabled={!dirty || saving} className={cx(btnPrimary, 'sm:w-auto')}>
                  {saving ? <Spinner /> : <Check className="h-4 w-4" aria-hidden="true" />}
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setThreshold(settings.confidenceThreshold)}
                  disabled={!dirty || saving}
                  className={btnSecondary}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset
                </button>
                <span className="text-xs text-slate-500 sm:ml-1 dark:text-slate-400" role="status">
                  {dirty ? `Unsaved change: ${settings.confidenceThreshold.toFixed(2)} → ${threshold.toFixed(2)}` : 'All changes saved.'}
                </span>
              </div>
            </section>

            <section className={cx(cardBase, 'p-5 sm:p-6')}>
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                  <Workflow className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">How a question is processed</h3>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">The same path for every chat message.</p>
                </div>
              </div>
              <ol className="mt-5 space-y-3">
                {PIPELINE_STEPS.map((step, index) => (
                  <li key={step} className="flex gap-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <div className="space-y-6">
            <section className={cx(cardBase, 'p-5 sm:p-6')}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Gemini assistant</h3>
                </div>
                <span
                  className={cx(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                    settings.geminiEnabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
                  )}
                >
                  <span className={cx('h-1.5 w-1.5 rounded-full', settings.geminiEnabled ? 'bg-emerald-500' : 'bg-slate-400')} aria-hidden="true" />
                  {settings.geminiEnabled ? 'On' : 'Off'}
                </span>
              </div>
              {settings.geminiEnabled ? (
                <>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Weak, complex, or follow-up questions go to Gemini with only the top FAQ candidates. Gemini must cite a
                    valid FAQ id, and its answer is accepted only for that FAQ. Otherwise the local result is used.
                  </p>
                  <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
                    Model: {settings.geminiModel ?? 'not set'}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Local NLP is handling every question. The chatbot works fully without Gemini. To turn Gemini on, add{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">GEMINI_API_KEY</code>{' '}
                    to <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">server/.env</code>{' '}
                    and restart the server.
                  </p>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className={cx(btnSecondary, 'mt-4 px-3.5 py-2 text-xs')}
                  >
                    Get a Gemini API key
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </>
              )}
            </section>

            <section className={cx(cardBase, 'p-5 sm:p-6')}>
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Security notes</h3>
              </div>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <li className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                  Admin sessions use a signed token that expires after 8 hours and stays in this browser tab only.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                  Rate limits protect chat, admin login, and API requests. Admin-only actions need a valid token.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                  The Gemini API key stays on the server. It is never sent to the browser or stored in the database.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                  In production, always set <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">ADMIN_PASSWORD</code>{' '}
                  and a <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">JWT_SECRET</code>{' '}
                  of 32 or more characters in <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">server/.env</code>.
                </li>
              </ul>
            </section>

            <p className="px-1 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
              Settings are stored in your local FAQ database and apply to new questions right away.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
