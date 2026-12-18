import { z } from 'zod';

export const MAX_KEYWORDS = 15;

export function normalizeKeywords(value: unknown): string[] {
  let raw: string[] = [];
  if (Array.isArray(value)) {
    raw = value.filter((item): item is string => typeof item === 'string');
  } else if (typeof value === 'string') {
    raw = value.split(/[;,]/);
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw) {
    const keyword = part.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!keyword || seen.has(keyword)) continue;
    seen.add(keyword);
    result.push(keyword.slice(0, 40));
    if (result.length >= MAX_KEYWORDS) break;
  }
  return result;
}

const keywordsSchema = z
  .union([z.array(z.string().max(200)).max(100), z.string().max(2000)])
  .optional()
  .transform((value) => normalizeKeywords(value));

export const faqCreateSchema = z
  .object({
    question: z.string().trim().min(5, 'Question must be at least 5 characters.').max(300, 'Question must be 300 characters or fewer.'),
    answer: z.string().trim().min(10, 'Answer must be at least 10 characters.').max(5000, 'Answer must be 5,000 characters or fewer.'),
    category: z.string().trim().min(2, 'Category must be at least 2 characters.').max(60, 'Category must be 60 characters or fewer.'),
    keywords: keywordsSchema,
  })
  .strict();

export const faqUpdateSchema = z
  .object({
    question: z.string().trim().min(5, 'Question must be at least 5 characters.').max(300, 'Question must be 300 characters or fewer.').optional(),
    answer: z.string().trim().min(10, 'Answer must be at least 10 characters.').max(5000, 'Answer must be 5,000 characters or fewer.').optional(),
    category: z.string().trim().min(2, 'Category must be at least 2 characters.').max(60, 'Category must be 60 characters or fewer.').optional(),
    keywords: keywordsSchema,
  })
  .strict();

export const faqIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/, 'Invalid FAQ id.');

export const chatHistoryItemSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(2000),
  })
  .strict();

export const chatSchema = z
  .object({
    message: z.string().trim().min(1, 'Type a question first.').max(500, 'Questions can be up to 500 characters long.'),
    sessionId: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_-]{8,64}$/, 'Invalid session id.')
      .optional(),
    history: z.array(chatHistoryItemSchema).max(12, 'History can have up to 12 messages.').optional(),
  })
  .strict();

export const searchQuerySchema = z
  .object({
    q: z
      .string({ error: 'Type something to search for.' })
      .trim()
      .min(2, 'Type at least 2 characters to search.')
      .max(300, 'Search text can be up to 300 characters long.'),
    limit: z.coerce
      .number({ error: 'Limit must be a number.' })
      .int('Limit must be a whole number.')
      .min(1, 'Limit must be between 1 and 50.')
      .max(50, 'Limit must be between 1 and 50.')
      .optional(),
    category: z.string().trim().min(1).max(60, 'Category must be 60 characters or fewer.').optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    password: z.string().min(1, 'Enter the admin password.').max(200, 'Password is too long.'),
  })
  .strict();

export const settingsSchema = z
  .object({
    confidenceThreshold: z
      .number({ error: 'Confidence threshold must be a number.' })
      .min(0.2, 'Threshold must be between 0.2 and 0.9.')
      .max(0.9, 'Threshold must be between 0.2 and 0.9.'),
  })
  .strict();

export const analyticsQuerySchema = z
  .object({
    range: z.enum(['7d', '30d', '90d', 'all']).optional(),
  })
  .partial();

export const activityQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).optional(),
    status: z.enum(['all', 'answered', 'unanswered']).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .partial();

export function firstZodMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Invalid input.';
}

export function formatZodErrors(error: z.ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({ path: issue.path.join('.') || 'body', message: issue.message }));
}
