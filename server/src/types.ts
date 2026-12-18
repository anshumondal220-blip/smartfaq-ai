export const DEFAULT_CATEGORIES = [
  'Products',
  'Services',
  'Pricing',
  'Accounts',
  'Password Recovery',
  'Technical Support',
  'Security',
  'Contact',
] as const;

export interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
}

export type ChatSource = 'nlp' | 'gemini' | 'none';

export interface ChatLog {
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

export interface Settings {
  confidenceThreshold: number;
}

export interface DatabaseShape {
  version: number;
  faqs: Faq[];
  chats: ChatLog[];
  settings: Settings;
  meta: {
    createdAt: string;
    updatedAt: string;
  };
}

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface MatchResult {
  faq: Faq;
  score: number;
  tfidf: number;
  fuzzy: number;
  semantic: number;
  keyword: number;
  exact: boolean;
}

export interface ChatResponse {
  id: string;
  sessionId: string;
  answer: string;
  answered: boolean;
  source: ChatSource;
  confidence: number;
  matchedFaq: Pick<Faq, 'id' | 'question' | 'category'> | null;
  matches: Array<{
    faqId: string;
    question: string;
    category: string;
    score: number;
  }>;
  suggestedQuestions: string[];
  followUps: string[];
  processingMs: number;
  gemini: {
    enabled: boolean;
    used: boolean;
    fallback: boolean;
  };
}

export class HttpError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'REQUEST_ERROR', details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class DatabaseError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DatabaseError';
  }
}
