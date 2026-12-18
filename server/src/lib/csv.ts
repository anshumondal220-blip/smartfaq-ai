import { parse } from 'csv-parse/sync';
import type { Faq } from '../types';
import { normalizeKeywords } from './validate';
import type { FaqInput } from './store';

export const CSV_COLUMNS = ['question', 'answer', 'category', 'keywords'] as const;
export const MAX_CSV_ROWS = 500;
export const MAX_CSV_BYTES = 2 * 1024 * 1024;

export class CsvFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CsvFormatError';
  }
}

export interface CsvImportResult {
  valid: FaqInput[];
  errors: Array<{ row: number; message: string }>;
  totalRows: number;
}

const REQUIRED_COLUMNS = ['question', 'answer', 'category'] as const;

/** Parse and validate an FAQ CSV file. Invalid rows are reported, not imported. */
export function parseFaqCsv(buffer: Buffer): CsvImportResult {
  if (buffer.length === 0) throw new CsvFormatError('The CSV file is empty.');
  if (buffer.length > MAX_CSV_BYTES) throw new CsvFormatError('The CSV file must be 2 MB or smaller.');

  let records: Array<Record<string, unknown>>;
  try {
    records = parse(buffer, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      relax_quotes: true,
      columns: (header: string[]) => {
        const normalized = header.map((name) => name.trim().toLowerCase());
        const missing = REQUIRED_COLUMNS.filter((column) => !normalized.includes(column));
        if (missing.length > 0) {
          throw new CsvFormatError(`CSV header must include: ${REQUIRED_COLUMNS.join(', ')}. Missing: ${missing.join(', ')}.`);
        }
        return normalized;
      },
    }) as Array<Record<string, unknown>>;
  } catch (error) {
    if (error instanceof CsvFormatError) throw error;
    throw new CsvFormatError('The CSV file could not be parsed. Check the format and try again.');
  }

  if (records.length === 0) throw new CsvFormatError('The CSV file has a header but no FAQ rows.');
  if (records.length > MAX_CSV_ROWS) {
    throw new CsvFormatError(`A CSV import can have up to ${MAX_CSV_ROWS} rows. This file has ${records.length}.`);
  }

  const valid: FaqInput[] = [];
  const errors: Array<{ row: number; message: string }> = [];

  records.forEach((record, index) => {
    const row = index + 2; // header is row 1
    const question = String(record.question ?? '').trim();
    const answer = String(record.answer ?? '').trim();
    const category = String(record.category ?? '').trim();
    const rawKeywords = record.keywords;

    const problems: string[] = [];
    if (question.length < 5) problems.push('question must have at least 5 characters');
    if (question.length > 300) problems.push('question must have 300 characters or fewer');
    if (answer.length < 10) problems.push('answer must have at least 10 characters');
    if (answer.length > 5000) problems.push('answer must be 5,000 characters or fewer');
    if (category.length < 2) problems.push('category must have at least 2 characters');
    if (category.length > 60) problems.push('category must be 60 characters or fewer');

    if (problems.length > 0) {
      errors.push({ row, message: problems.join('; ') });
      return;
    }
    valid.push({
      question,
      answer,
      category,
      keywords: normalizeKeywords(rawKeywords === undefined || rawKeywords === null ? '' : String(rawKeywords)),
    });
  });

  return { valid, errors, totalRows: records.length };
}

function escapeCsv(value: string): string {
  const text = value ?? '';
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Serialize FAQs to CSV text. Keywords are joined with semicolons. */
export function toFaqCsv(faqs: Faq[]): string {
  const lines = [CSV_COLUMNS.join(',')];
  for (const faq of faqs) {
    lines.push(
      [
        escapeCsv(faq.question),
        escapeCsv(faq.answer),
        escapeCsv(faq.category),
        escapeCsv(faq.keywords.join('; ')),
      ].join(','),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}
