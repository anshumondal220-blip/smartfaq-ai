import { DEFAULT_CATEGORIES, type ChatLog, type Faq, type Settings } from '../types';

export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

export interface QuestionSummary {
  question: string;
  count: number;
  answeredCount: number;
  category: string | null;
  lastAsked: string;
}

export interface CategoryStat {
  category: string;
  faqs: number;
  questions: number;
  answered: number;
  unanswered: number;
}

export interface DailyPoint {
  date: string;
  label: string;
  questions: number;
  answered: number;
  unanswered: number;
}

export interface AnalyticsResult {
  generatedAt: string;
  range: AnalyticsRange;
  geminiEnabled: boolean;
  settings: Settings;
  totals: {
    faqs: number;
    categories: number;
    questions: number;
    answered: number;
    unanswered: number;
    successRate: number;
    avgResponseMs: number;
  };
  popularQuestions: QuestionSummary[];
  unansweredQuestions: QuestionSummary[];
  categoryStats: CategoryStat[];
  daily: DailyPoint[];
  sources: { nlp: number; gemini: number; none: number };
  recentActivity: ChatLog[];
}

const RANGE_DAYS: Record<Exclude<AnalyticsRange, 'all'>, number> = { '7d': 7, '30d': 30, '90d': 90 };
const DAY_MS = 24 * 60 * 60 * 1000;

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function normalizeQuestion(question: string): string {
  return question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function summarizeQuestions(chats: ChatLog[], limit: number): QuestionSummary[] {
  const groups = new Map<string, { question: string; count: number; answeredCount: number; category: string | null; lastAsked: string }>();
  // Chats are expected oldest first; sort a copy by date so callers can pass any order.
  const ordered = [...chats].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const chat of ordered) {
    const key = normalizeQuestion(chat.question) || chat.question;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        question: chat.question,
        count: 1,
        answeredCount: chat.answered ? 1 : 0,
        category: chat.category,
        lastAsked: chat.createdAt,
      });
    } else {
      existing.count += 1;
      existing.answeredCount += chat.answered ? 1 : 0;
      existing.lastAsked = chat.createdAt;
      if (chat.category) existing.category = chat.category;
      existing.question = chat.question;
    }
  }
  return [...groups.values()]
    .sort((a, b) => b.count - a.count || b.lastAsked.localeCompare(a.lastAsked))
    .slice(0, limit);
}

/** Build every number shown on the admin dashboard and analytics pages. */
export function buildAnalytics(
  faqs: Faq[],
  allChats: ChatLog[],
  settings: Settings,
  range: AnalyticsRange,
  geminiEnabled: boolean,
  now: Date = new Date(),
): AnalyticsResult {
  const todayStart = startOfUtcDay(now);
  const cutoff = range === 'all' ? null : todayStart - (RANGE_DAYS[range] - 1) * DAY_MS;
  const chats = cutoff === null ? allChats : allChats.filter((chat) => Date.parse(chat.createdAt) >= cutoff);

  const answered = chats.filter((chat) => chat.answered).length;
  const questions = chats.length;
  const totalMs = chats.reduce((sum, chat) => sum + (Number.isFinite(chat.processingMs) ? chat.processingMs : 0), 0);

  // Daily buckets for the activity chart.
  let firstDay: number;
  let bucketCount: number;
  if (range !== 'all') {
    firstDay = cutoff as number;
    bucketCount = RANGE_DAYS[range];
  } else {
    let earliest = todayStart;
    for (const chat of chats) {
      const time = Date.parse(chat.createdAt);
      if (Number.isFinite(time)) earliest = Math.min(earliest, startOfUtcDay(new Date(time)));
    }
    firstDay = Math.max(earliest, todayStart - 89 * DAY_MS);
    bucketCount = Math.round((todayStart - firstDay) / DAY_MS) + 1;
  }
  const dailyMap = new Map<string, DailyPoint>();
  for (let i = 0; i < bucketCount; i += 1) {
    const key = dayKey(firstDay + i * DAY_MS);
    dailyMap.set(key, {
      date: key,
      label: new Date(key + 'T00:00:00.000Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      questions: 0,
      answered: 0,
      unanswered: 0,
    });
  }
  for (const chat of chats) {
    const time = Date.parse(chat.createdAt);
    if (!Number.isFinite(time)) continue;
    const bucket = dailyMap.get(dayKey(time));
    if (!bucket) continue;
    bucket.questions += 1;
    if (chat.answered) bucket.answered += 1;
    else bucket.unanswered += 1;
  }

  // Category stats cover every default category plus any custom category in use.
  const categoryNames: string[] = [...DEFAULT_CATEGORIES];
  const ensureCategory = (name: string) => {
    if (!categoryNames.includes(name)) categoryNames.push(name);
  };
  faqs.forEach((faq) => ensureCategory(faq.category));
  chats.forEach((chat) => {
    if (chat.category) ensureCategory(chat.category);
  });
  const faqCounts = new Map<string, number>();
  faqs.forEach((faq) => faqCounts.set(faq.category, (faqCounts.get(faq.category) ?? 0) + 1));
  const categoryStats: CategoryStat[] = categoryNames.map((category) => {
    const categoryChats = chats.filter((chat) => chat.category === category);
    const categoryAnswered = categoryChats.filter((chat) => chat.answered).length;
    return {
      category,
      faqs: faqCounts.get(category) ?? 0,
      questions: categoryChats.length,
      answered: categoryAnswered,
      unanswered: categoryChats.length - categoryAnswered,
    };
  });
  categoryStats.sort((a, b) => b.questions - a.questions || b.faqs - a.faqs || a.category.localeCompare(b.category));

  const sources = { nlp: 0, gemini: 0, none: 0 };
  chats.forEach((chat) => {
    if (chat.source === 'nlp' || chat.source === 'gemini' || chat.source === 'none') sources[chat.source] += 1;
  });

  return {
    generatedAt: now.toISOString(),
    range,
    geminiEnabled,
    settings,
    totals: {
      faqs: faqs.length,
      categories: categoryStats.filter((stat) => stat.faqs > 0).length,
      questions,
      answered,
      unanswered: questions - answered,
      successRate: questions === 0 ? 0 : Math.round((answered / questions) * 1000) / 10,
      avgResponseMs: questions === 0 ? 0 : Math.round(totalMs / questions),
    },
    popularQuestions: summarizeQuestions(chats, 8),
    unansweredQuestions: summarizeQuestions(chats.filter((chat) => !chat.answered), 8),
    categoryStats,
    daily: [...dailyMap.values()],
    sources,
    recentActivity: [...chats].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10),
  };
}
