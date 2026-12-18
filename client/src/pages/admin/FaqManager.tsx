import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  cardBase,
  EmptyState,
  ErrorBanner,
  inputBase,
  labelBase,
  Modal,
  Spinner,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { cx, formatDate } from '../../lib/format';
import type { CategoryInfo, Faq, FaqPayload, ImportResult } from '../../types';

const PAGE_SIZE = 8;
const MAX_KEYWORDS = 15;

const DEFAULT_CATEGORY_NAMES = [
  'Products',
  'Services',
  'Pricing',
  'Accounts',
  'Password Recovery',
  'Technical Support',
  'Security',
  'Contact',
];

function splitKeywords(value: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of value.split(/[;,]/)) {
    const keyword = part.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!keyword || seen.has(keyword)) continue;
    seen.add(keyword);
    result.push(keyword.slice(0, 40));
    if (result.length >= MAX_KEYWORDS) break;
  }
  return result;
}

// ------------------------------------------------------------ Add / edit form

interface FaqFormModalProps {
  faq: Faq | null;
  categoryOptions: string[];
  onClose: () => void;
  onSaved: (faq: Faq, mode: 'create' | 'edit') => void;
}

function FaqFormModal({ faq, categoryOptions, onClose, onSaved }: FaqFormModalProps) {
  const [question, setQuestion] = useState(faq?.question ?? '');
  const [answer, setAnswer] = useState(faq?.answer ?? '');
  const [category, setCategory] = useState(faq?.category ?? '');
  const [keywordsText, setKeywordsText] = useState(faq?.keywords.join(', ') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isEdit = faq !== null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const cleanQuestion = question.trim();
    const cleanAnswer = answer.trim();
    const cleanCategory = category.trim();
    if (cleanQuestion.length < 5) {
      setError('Question must be at least 5 characters.');
      return;
    }
    if (cleanQuestion.length > 300) {
      setError('Question must be 300 characters or fewer.');
      return;
    }
    if (cleanAnswer.length < 10) {
      setError('Answer must be at least 10 characters.');
      return;
    }
    if (cleanAnswer.length > 5000) {
      setError('Answer must be 5,000 characters or fewer.');
      return;
    }
    if (cleanCategory.length < 2) {
      setError('Enter a category with at least 2 characters.');
      return;
    }

    const payload: FaqPayload = {
      question: cleanQuestion,
      answer: cleanAnswer,
      category: cleanCategory,
      keywords: splitKeywords(keywordsText),
    };

    setSaving(true);
    setError(null);
    try {
      const saved = faq ? await api.updateFaq(faq.id, payload) : await api.createFaq(payload);
      onSaved(saved, isEdit ? 'edit' : 'create');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the FAQ. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit FAQ' : 'Add FAQ'}
      description={
        isEdit
          ? `Update the verified answer. Changes apply to new chat questions right away.`
          : 'Write a clear question and a verified answer. The chatbot will use it immediately.'
      }
      onClose={() => {
        if (!saving) onClose();
      }}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={btnSecondary}>
            Cancel
          </button>
          <button type="submit" form="faq-form" disabled={saving} className={btnPrimary}>
            {saving ? <Spinner /> : null}
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Add FAQ'}
          </button>
        </>
      }
    >
      <form id="faq-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="faq-question" className={labelBase}>
              Question
            </label>
            <span className="text-[11px] text-slate-400 tabular-nums">{question.length}/300</span>
          </div>
          <input
            id="faq-question"
            name="question"
            type="text"
            value={question}
            onChange={(event) => setQuestion(event.target.value.slice(0, 300))}
            placeholder="Example: Do you offer a discount for nonprofits?"
            maxLength={300}
            required
            autoFocus
            className={inputBase}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="faq-answer" className={labelBase}>
              Verified answer
            </label>
            <span className="text-[11px] text-slate-400 tabular-nums">{answer.length}/5000</span>
          </div>
          <textarea
            id="faq-answer"
            name="answer"
            value={answer}
            onChange={(event) => setAnswer(event.target.value.slice(0, 5000))}
            placeholder="Write the exact answer the chatbot should give. Use blank lines to separate paragraphs."
            rows={7}
            maxLength={5000}
            required
            className={cx(inputBase, 'resize-y leading-relaxed')}
          />
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            The chatbot returns this answer as written. Keep it accurate and customer-friendly.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="faq-category" className={labelBase}>
              Category
            </label>
            <input
              id="faq-category"
              name="category"
              type="text"
              value={category}
              onChange={(event) => setCategory(event.target.value.slice(0, 60))}
              placeholder="Pick or type a category"
              list="faq-category-options"
              maxLength={60}
              required
              className={inputBase}
            />
            <datalist id="faq-category-options">
              {categoryOptions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="faq-keywords" className={labelBase}>
              Keywords <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="faq-keywords"
              name="keywords"
              type="text"
              value={keywordsText}
              onChange={(event) => setKeywordsText(event.target.value.slice(0, 600))}
              placeholder="discount, nonprofit, education"
              className={inputBase}
            />
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Keywords help local matching. Separate them with commas (or semicolons), up to {MAX_KEYWORDS}. Add the words
          visitors are likely to use.
        </p>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Modal>
  );
}

// --------------------------------------------------------------- FAQ manager

export default function FaqManager() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [formState, setFormState] = useState<{ faq: Faq | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Faq | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([api.faqs(), api.categories()])
      .then(([faqList, categoryList]) => {
        if (cancelled) return;
        setFaqs(faqList);
        setCategories(categoryList);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load FAQs. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  // "Add FAQ" links elsewhere in the admin open the form directly.
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setFormState({ faq: null });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const refreshCategories = useCallback(() => {
    api
      .categories()
      .then(setCategories)
      .catch(() => {
        // Keep the previous category counts; the list still works.
      });
  }, []);

  const categoryNames = useMemo(() => {
    const names = [...DEFAULT_CATEGORY_NAMES];
    for (const item of categories) if (!names.includes(item.name)) names.push(item.name);
    for (const faq of faqs) if (!names.includes(faq.category)) names.push(faq.category);
    return names;
  }, [categories, faqs]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return faqs.filter((faq) => {
      if (categoryFilter !== 'all' && faq.category !== categoryFilter) return false;
      if (!query) return true;
      return (
        faq.question.toLowerCase().includes(query) ||
        faq.answer.toLowerCase().includes(query) ||
        faq.category.toLowerCase().includes(query) ||
        faq.keywords.some((keyword) => keyword.toLowerCase().includes(query))
      );
    });
  }, [faqs, search, categoryFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const paged = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleCategoryChange = (value: string) => {
    setCategoryFilter(value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setPage(1);
  };

  const handleSaved = (saved: Faq, mode: 'create' | 'edit') => {
    setFaqs((previous) => (mode === 'create' ? [saved, ...previous] : previous.map((item) => (item.id === saved.id ? saved : item))));
    setFormState(null);
    if (mode === 'create') {
      setSearch('');
      setCategoryFilter('all');
      setPage(1);
    }
    refreshCategories();
    toast(mode === 'create' ? 'FAQ added. It is live in the chat now.' : 'FAQ updated. The chat uses the new answer now.', 'success');
  };

  const openDelete = (faq: Faq) => {
    setDeleteError(null);
    setDeleteTarget(faq);
  };

  const closeDelete = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteFaq(deleteTarget.id);
      setFaqs((previous) => previous.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setImportReport(null);
      refreshCategories();
      toast('FAQ deleted.', 'success');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete the FAQ. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    if (faqs.length === 0) {
      toast('There are no FAQs to export yet.', 'info');
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = '/api/faqs/export';
    anchor.download = 'smartfaq-faqs.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    toast('CSV export started. Check your downloads.', 'success');
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || importing) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast('Choose a .csv file to import.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast('The CSV file must be 2 MB or smaller.', 'error');
      return;
    }
    setImporting(true);
    setImportReport(null);
    try {
      const result = await api.importFaqs(file);
      setImportReport(result);
      toast(
        result.skipped > 0
          ? `Imported ${result.imported} FAQs. ${result.skipped} row${result.skipped === 1 ? '' : 's'} skipped.`
          : `Imported ${result.imported} FAQ${result.imported === 1 ? '' : 's'}.`,
        result.skipped > 0 ? 'info' : 'success',
      );
      setSearch('');
      setCategoryFilter('all');
      setPage(1);
      setReloadTick((value) => value + 1);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not import the CSV file.';
      if (err instanceof ApiError) {
        const details = err.details as { errors?: Array<{ row: number; message: string }>; totalRows?: number } | undefined;
        if (Array.isArray(details?.errors) && details.errors.length > 0) {
          setImportReport({
            imported: 0,
            skipped: details.errors.length,
            totalRows: details.totalRows ?? details.errors.length,
            errors: details.errors,
            faqs: [],
          });
        }
      }
      toast(message, 'error');
    } finally {
      setImporting(false);
    }
  };

  const triggerImport = () => {
    if (importing) return;
    fileInputRef.current?.click();
  };

  const busy = loading || importing;
  const showEmptyLibrary = !loading && !error && faqs.length === 0;
  const showFirstLoad = loading && faqs.length === 0 && !error;

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(event) => void handleFileChange(event)}
        aria-label="Choose a CSV file to import"
        tabIndex={-1}
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">FAQ manager</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Add, edit, search, and filter the verified answers the chatbot uses. Changes go live immediately.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReloadTick((value) => value + 1)}
            disabled={busy}
            className={cx(btnGhost, 'border border-slate-200 px-3 py-2 dark:border-white/10')}
            aria-label="Reload FAQs"
            title="Reload FAQs"
          >
            <RefreshCw className={cx('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" />
          </button>
          <button type="button" onClick={handleExport} disabled={busy} className={cx(btnSecondary, 'px-3.5 py-2')}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
          <button type="button" onClick={triggerImport} disabled={busy} className={cx(btnSecondary, 'px-3.5 py-2')}>
            {importing ? <Spinner /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            {importing ? 'Importing...' : 'Import CSV'}
          </button>
          <button type="button" onClick={() => setFormState({ faq: null })} disabled={busy} className={cx(btnPrimary, 'px-3.5 py-2')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add FAQ
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setReloadTick((value) => value + 1)} />}

      {showFirstLoad && (
        <div className="space-y-3" aria-label="Loading FAQs">
          <div className={cx(cardBase, 'h-20 animate-pulse')} />
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className={cx(cardBase, 'h-32 animate-pulse')} />
          ))}
        </div>
      )}

      {showEmptyLibrary && (
        <div className={cardBase}>
          <EmptyState
            icon={BookOpen}
            title="No FAQs yet"
            description="Add your first FAQ or import a CSV file. The chatbot cannot answer questions until at least one FAQ exists."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setFormState({ faq: null })} className={btnPrimary}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add FAQ
                </button>
                <button type="button" onClick={triggerImport} disabled={importing} className={btnSecondary}>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Import CSV
                </button>
              </div>
            }
          />
        </div>
      )}

      {faqs.length > 0 && (
        <>
          <div className={cx(cardBase, 'flex flex-col gap-3 p-4 lg:flex-row lg:items-center')}>
            <div className="relative w-full lg:max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Search questions, answers, keywords..."
                aria-label="Search FAQs"
                maxLength={100}
                className={cx(inputBase, 'pr-10 pl-10')}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  aria-label="Clear FAQ search"
                  className="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <select
              value={categoryFilter}
              onChange={(event) => handleCategoryChange(event.target.value)}
              aria-label="Filter by category"
              className={cx(inputBase, 'w-full lg:w-56')}
            >
              <option value="all">All categories ({faqs.length})</option>
              {categoryNames.map((name) => {
                const count = faqs.filter((faq) => faq.category === name).length;
                return (
                  <option key={name} value={name}>
                    {name} ({count})
                  </option>
                );
              })}
            </select>
            <p className="text-xs text-slate-500 lg:ml-auto dark:text-slate-400" role="status">
              Showing {filtered.length} of {faqs.length} FAQ{faqs.length === 1 ? '' : 's'}
              {search.trim() || categoryFilter !== 'all' ? ' (filtered)' : ''}
            </p>
          </div>

          {importReport && (
            <div
              role="status"
              className={cx(
                'rounded-2xl border p-4 text-sm',
                importReport.imported === 0 || importReport.skipped > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  {importReport.imported === 0 || importReport.skipped > 0 ? (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold">
                      CSV import: {importReport.imported} of {importReport.totalRows} row{importReport.totalRows === 1 ? '' : 's'} imported
                      {importReport.skipped > 0 ? `, ${importReport.skipped} skipped` : ''}.
                    </p>
                    {importReport.errors.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed">
                        {importReport.errors.slice(0, 8).map((item) => (
                          <li key={`${item.row}-${item.message}`}>
                            Row {item.row}: {item.message}
                          </li>
                        ))}
                        {importReport.errors.length > 8 && <li>...and {importReport.errors.length - 8} more.</li>}
                      </ul>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setImportReport(null)}
                  aria-label="Dismiss import report"
                  className="-mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className={cardBase}>
              <EmptyState
                icon={Search}
                title="No FAQs match your filters"
                description="Try a different keyword or category. Your filters may be too narrow."
                action={
                  <button type="button" onClick={clearFilters} className={btnSecondary}>
                    Clear filters
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <ul className="space-y-3" aria-label="FAQ list">
                {paged.map((faq) => (
                  <li
                    key={faq.id}
                    className={cx(cardBase, 'p-4 transition hover:border-brand-200 sm:p-5 dark:hover:border-brand-400/30')}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                            {faq.category}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">{faq.id}</span>
                          <span className="text-[11px] text-slate-400">Updated {formatDate(faq.updatedAt)}</span>
                        </div>
                        <h3 className="mt-2 font-display text-base leading-snug font-bold text-slate-900 dark:text-white">
                          {faq.question}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{faq.answer}</p>
                        {faq.keywords.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {faq.keywords.slice(0, 8).map((keyword) => (
                              <span
                                key={keyword}
                                className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-white/5 dark:text-slate-400"
                              >
                                {keyword}
                              </span>
                            ))}
                            {faq.keywords.length > 8 && (
                              <span className="px-1 py-0.5 text-[11px] text-slate-400">+{faq.keywords.length - 8} more</span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-stretch">
                        <button
                          type="button"
                          onClick={() => setFormState({ faq })}
                          disabled={busy}
                          className={cx(btnSecondary, 'px-3 py-2 text-xs')}
                          aria-label={`Edit FAQ: ${faq.question}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openDelete(faq)}
                          disabled={busy}
                          className={cx(
                            btnGhost,
                            'px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-300 dark:hover:bg-rose-500/10 dark:hover:text-rose-200',
                          )}
                          aria-label={`Delete FAQ: ${faq.question}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Showing {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filtered.length)} of {filtered.length} matching FAQ
                  {filtered.length === 1 ? '' : 's'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage <= 1}
                    className={cx(btnSecondary, 'px-3 py-1.5 text-xs')}
                  >
                    Previous
                  </button>
                  <span className="px-2 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                    Page {currentPage} of {pageCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
                    disabled={currentPage >= pageCount}
                    className={cx(btnSecondary, 'px-3 py-1.5 text-xs')}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {formState && (
        <FaqFormModal
          key={formState.faq?.id ?? 'new'}
          faq={formState.faq}
          categoryOptions={categoryNames}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
        />
      )}

      {deleteTarget && (
        <Modal
          title="Delete this FAQ?"
          description="This action cannot be undone."
          onClose={closeDelete}
          footer={
            <>
              <button type="button" onClick={closeDelete} disabled={deleting} className={btnSecondary}>
                Cancel
              </button>
              <button type="button" onClick={() => void confirmDelete()} disabled={deleting} className={btnDanger}>
                {deleting ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                {deleting ? 'Deleting...' : 'Delete FAQ'}
              </button>
            </>
          }
        >
          <div className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              The FAQ is removed from the knowledge base right away. The chatbot stops using it for new answers. Old chat
              logs stay in analytics.
            </p>
            <p className="rounded-xl bg-slate-50 px-4 py-3 font-medium text-slate-800 dark:bg-white/5 dark:text-slate-100">
              {deleteTarget.question}
            </p>
            {deleteError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
              >
                {deleteError}
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
