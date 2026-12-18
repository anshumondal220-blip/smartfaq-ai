export type ChatSource = 'nlp' | 'gemini' | 'none';
export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';
export type ChatRole = 'user' | 'assistant';

export interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FaqPayload {
  question: string;
  answer: string;
  category: string;
  keywords: string[];
}

export interface CategoryInfo {
  name: string;
  faqCount: number;
}

export interface Suggestion {
  id: string;
  question: string;
  category: string;
}

export interface MatchedFaq {
  id: string;
  question: string;
  category: string;
}

export interface ChatApiResponse {
  id: string;
  sessionId: string;
  answer: string;
  answered: boolean;
  source: ChatSource;
  confidence: number;
  matchedFaq: MatchedFaq | null;
  matches: Array<{ faqId: string; question: string; category: string; score: number }>;
  suggestedQuestions: string[];
  followUps: string[];
  processingMs: number;
  gemini: { enabled: boolean; used: boolean; fallback: boolean };
}

export interface HealthInfo {
  status: 'ok' | 'degraded';
  database: string;
  faqCount: number;
  geminiEnabled: boolean;
  geminiModel: string | null;
  uptimeSeconds: number;
}

export interface AdminSettings {
  confidenceThreshold: number;
  geminiEnabled: boolean;
  geminiModel: string | null;
}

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

export interface ActivityLog {
  id: string;
  sessionId: string;
  question: string;
  answer: string;
  answered: boolean;
  source: ChatSource;
  matchedFaqId: string | null;
  matchedQuestion: string | null;
  category: string | null;
  confidence: number;
  processingMs: number;
  createdAt: string;
}

export interface AnalyticsData {
  generatedAt: string;
  range: AnalyticsRange;
  geminiEnabled: boolean;
  settings: { confidenceThreshold: number };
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
  recentActivity: ActivityLog[];
}

export interface ActivityResult {
  total: number;
  items: ActivityLog[];
}

export interface ImportResult {
  imported: number;
  skipped: number;
  totalRows: number;
  errors: Array<{ row: number; message: string }>;
  faqs: Faq[];
}
