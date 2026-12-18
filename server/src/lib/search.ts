import type { Faq } from '../types';
import { FaqMatcher } from './matcher';
import { cleanText, tokenize } from './nlp';

type SearchField = 'question' | 'keywords' | 'category' | 'answer';

export interface FaqSearchResult {
  faq: Faq;
  score: number;
  matchedFields: SearchField[];
}

interface SearchFieldEntry {
  name: SearchField;
  text: string;
  tokens: Set<string>;
}

const FIELD_ORDER: SearchField[] = ['question', 'keywords', 'category', 'answer'];
const FIELD_WEIGHT: Record<SearchField, number> = {
  question: 1,
  keywords: 0.8,
  category: 0.65,
  answer: 0.45,
};

/** A matcher score this strong counts as a hit even without a literal word match (synonyms, typos). */
const MATCHER_ONLY_FLOOR = 0.58;
const MATCHER_WEIGHT = 0.4;
const COVERAGE_WEIGHT = 0.6;
const PHRASE_BONUS = 0.15;

export const DEFAULT_SEARCH_LIMIT = 10;

function toFields(faq: Faq): SearchFieldEntry[] {
  const texts: Record<SearchField, string> = {
    question: faq.question,
    keywords: faq.keywords.join(' '),
    category: faq.category,
    answer: faq.answer,
  };
  return FIELD_ORDER.map((name) => ({
    name,
    text: cleanText(texts[name]),
    tokens: new Set(tokenize(texts[name])),
  }));
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Search every FAQ for any word or phrase in the question, answer, category, or
 * keywords. Results blend literal word coverage with the semantic matcher, so
 * synonyms and small typos also work. Returns results ranked by score.
 */
export function searchFaqs(
  faqs: Faq[],
  query: string,
  options: { limit?: number; category?: string } = {},
): { total: number; results: FaqSearchResult[] } {
  const clean = cleanText(query);
  if (clean.length < 2) return { total: 0, results: [] };

  const wantedCategory = options.category?.trim().toLowerCase();
  const pool = wantedCategory ? faqs.filter((faq) => faq.category.toLowerCase() === wantedCategory) : faqs;
  if (pool.length === 0) return { total: 0, results: [] };

  const tokens = [...new Set(tokenize(query))];
  const matcherScores = new Map(new FaqMatcher(pool).match(query).map((match) => [match.faq.id, match.score]));
  const phrase = ` ${clean} `;
  const results: FaqSearchResult[] = [];

  for (const faq of pool) {
    const fields = toFields(faq);
    const matched = new Set<SearchField>();
    let phraseMatched = false;

    for (const field of fields) {
      if (` ${field.text} `.includes(phrase)) {
        matched.add(field.name);
        phraseMatched = true;
      }
    }

    let coverageSum = 0;
    for (const token of tokens) {
      let weight = 0;
      for (const field of fields) {
        if (!field.tokens.has(token)) continue;
        weight = Math.max(weight, FIELD_WEIGHT[field.name]);
        matched.add(field.name);
      }
      coverageSum += weight;
    }

    const matcherScore = matcherScores.get(faq.id) ?? 0;
    if (matched.size === 0 && matcherScore < MATCHER_ONLY_FLOOR) continue;

    const coverage = tokens.length > 0 ? coverageSum / tokens.length : 0;
    const score = COVERAGE_WEIGHT * coverage + MATCHER_WEIGHT * matcherScore + (phraseMatched ? PHRASE_BONUS : 0);
    results.push({
      faq,
      score: round(Math.min(1, score)),
      matchedFields: fields.map((field) => field.name).filter((name) => matched.has(name)),
    });
  }

  results.sort((a, b) => b.score - a.score || a.faq.id.localeCompare(b.faq.id));
  return {
    total: results.length,
    results: results.slice(0, options.limit ?? DEFAULT_SEARCH_LIMIT),
  };
}
