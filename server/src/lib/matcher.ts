import type { Faq, MatchResult } from '../types';
import {
  buildTfIdf,
  buildTfIdfVector,
  cleanText,
  conceptSimilarity,
  cosineSimilarity,
  extractConcepts,
  idfOf,
  jaroWinkler,
  tokenize,
  type TfIdfModel,
} from './nlp';

interface IndexedFaq {
  faq: Faq;
  tokens: string[];
  tokenSet: Set<string>;
  keywordStems: Set<string>;
  keywordPhrases: string[];
  concepts: Set<string>;
  vector: Map<string, number>;
  vocab: string[];
  questionNorm: string;
}

const WEIGHTS = {
  tfidf: 0.3,
  lexical: 0.27,
  fuzzy: 0.13,
  semantic: 0.2,
  keyword: 0.1,
};

const FUZZY_TOKEN_FLOOR = 0.82;
/** A query made only of typos must have every word this close to a FAQ word. */
const TYPO_TOKEN_FLOOR = 0.88;

/**
 * Hybrid local matcher. For each FAQ it blends:
 *  - TF-IDF cosine similarity over question + keyword terms
 *  - Lexical coverage of query terms (IDF weighted)
 *  - Fuzzy token similarity (Jaro-Winkler, handles typos and word forms)
 *  - Semantic similarity over synonym concepts
 *  - Keyword hits, including multi-word keyphrases
 */
export class FaqMatcher {
  private readonly index: IndexedFaq[];
  private readonly model: TfIdfModel;

  constructor(faqs: Faq[]) {
    const prepared = faqs.map((faq) => {
      const questionTokens = tokenize(faq.question);
      const keywordTokens = faq.keywords.flatMap((keyword) => tokenize(keyword));
      return { faq, questionTokens, keywordTokens };
    });

    this.model = buildTfIdf(prepared.map((item) => [...item.questionTokens, ...item.keywordTokens]));

    this.index = prepared.map(({ faq, questionTokens, keywordTokens }) => {
      const termWeights = new Map<string, number>();
      const addWeight = (token: string, weight: number) => {
        termWeights.set(token, (termWeights.get(token) ?? 0) + weight);
      };
      questionTokens.forEach((token) => addWeight(token, 1));
      keywordTokens.forEach((token) => addWeight(token, 0.7));

      const keywordPhrases = faq.keywords
        .map((keyword) => cleanText(keyword))
        .filter((phrase) => phrase.length >= 4);
      const allTokens = [...questionTokens, ...keywordTokens];
      return {
        faq,
        tokens: allTokens,
        tokenSet: new Set(allTokens),
        keywordStems: new Set(keywordTokens),
        keywordPhrases,
        concepts: extractConcepts(allTokens),
        vector: buildTfIdfVector(termWeights, this.model),
        vocab: [...new Set(allTokens)],
        questionNorm: cleanText(faq.question),
      };
    });
  }

  /** Returns all FAQs ranked by match score (highest first). */
  match(query: string, limit?: number): MatchResult[] {
    const queryNorm = cleanText(query);
    const tokens = tokenize(query);
    const uniqueTokens = [...new Set(tokens)];
    const results: MatchResult[] = [];

    const queryWeights = new Map<string, number>();
    for (const token of tokens) queryWeights.set(token, (queryWeights.get(token) ?? 0) + 1);
    const queryVector = buildTfIdfVector(queryWeights, this.model);
    const tokenIdf = new Map(uniqueTokens.map((token) => [token, idfOf(token, this.model)]));
    const totalIdf = [...tokenIdf.values()].reduce((sum, value) => sum + value, 0);
    const queryConcepts = extractConcepts(uniqueTokens);
    const paddedQuery = ` ${queryNorm} `;

    for (const entry of this.index) {
      const exact = queryNorm.length > 0 && queryNorm === entry.questionNorm;
      if (exact) {
        results.push({
          faq: entry.faq,
          score: 1,
          tfidf: 1,
          fuzzy: 1,
          semantic: 1,
          keyword: 1,
          exact: true,
        });
        continue;
      }
      if (totalIdf === 0) {
        results.push({ faq: entry.faq, score: 0, tfidf: 0, fuzzy: 0, semantic: 0, keyword: 0, exact: false });
        continue;
      }

      // 1. TF-IDF cosine similarity.
      const tfidf = cosineSimilarity(queryVector, entry.vector);

      // 2. Lexical coverage, weighted by how rare each query term is.
      let lexicalSum = 0;
      for (const token of uniqueTokens) {
        if (entry.tokenSet.has(token)) lexicalSum += tokenIdf.get(token) ?? 0;
      }
      const lexical = lexicalSum / totalIdf;

      // 3. Fuzzy similarity (typos and word variants).
      let fuzzySum = 0;
      let allTokensNearMatch = true;
      for (const token of uniqueTokens) {
        const idf = tokenIdf.get(token) ?? 0;
        if (entry.tokenSet.has(token)) {
          fuzzySum += idf;
          continue;
        }
        let best = 0;
        for (const candidate of entry.vocab) {
          const similarity = jaroWinkler(token, candidate);
          if (similarity > best) best = similarity;
          if (best >= 0.98) break;
        }
        if (best < TYPO_TOKEN_FLOOR) allTokensNearMatch = false;
        if (best >= FUZZY_TOKEN_FLOOR) fuzzySum += idf * best;
      }
      let fuzzy = fuzzySum / totalIdf;
      const wholeSimilarity = jaroWinkler(queryNorm, entry.questionNorm);
      if (wholeSimilarity > 0.92) fuzzy = Math.max(fuzzy, wholeSimilarity);

      // 4. Semantic concept similarity.
      const semantic = conceptSimilarity(queryConcepts, entry.concepts);

      // 5. Keyword hits, including multi-word keyphrases.
      let keywordSum = 0;
      for (const token of uniqueTokens) {
        const idf = tokenIdf.get(token) ?? 0;
        if (entry.keywordStems.has(token)) {
          keywordSum += idf;
          continue;
        }
        let best = 0;
        for (const keywordStem of entry.keywordStems) {
          best = Math.max(best, jaroWinkler(token, keywordStem));
        }
        if (best >= 0.88) keywordSum += idf * best * 0.85;
      }
      let keyword = keywordSum / totalIdf;
      let phraseHits = 0;
      for (const phrase of entry.keywordPhrases) {
        if (phrase.includes(' ') && paddedQuery.includes(` ${phrase} `)) phraseHits += 1;
      }
      keyword = Math.min(1, keyword + phraseHits * 0.12);

      const blended =
        WEIGHTS.tfidf * tfidf +
        WEIGHTS.lexical * lexical +
        WEIGHTS.fuzzy * fuzzy +
        WEIGHTS.semantic * semantic +
        WEIGHTS.keyword * keyword;
      // A question written only with typos has no exact tokens. Let strong fuzzy matches carry it.
      const typoOnlyQuery = lexical === 0 && fuzzy >= 0.8 && allTokensNearMatch && uniqueTokens.length > 0;
      const score = Math.max(0, Math.min(1, typoOnlyQuery ? Math.max(blended, 0.62 * fuzzy) : blended));

      results.push({
        faq: entry.faq,
        score: round(score),
        tfidf: round(tfidf),
        fuzzy: round(fuzzy),
        semantic: round(semantic),
        keyword: round(keyword),
        exact: false,
      });
    }

    results.sort((a, b) => b.score - a.score || a.faq.id.localeCompare(b.faq.id));
    return typeof limit === 'number' ? results.slice(0, limit) : results;
  }
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

const FOLLOW_UP_START = /^(what|how)\s+about\b|^(and|also|but|so|then|ok(ay)?|what if|what else|anything else|how else)\b/i;
const PRONOUN = /\b(it|its|they|them|their|this|that|these|those|he|she|one|ones|there|here)\b/i;

/** Heuristic: does this message depend on the previous question? */
export function isFollowUp(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (FOLLOW_UP_START.test(trimmed)) return true;
  const words = cleanText(trimmed).split(' ').filter(Boolean);
  if (PRONOUN.test(trimmed) && words.length <= 12) return true;
  if (words.length <= 4 && /\b(and|or|also|too|else)\b/i.test(trimmed)) return true;
  return false;
}

/**
 * Build the local matcher query. Follow-ups are joined with the previous user
 * question. The new message is repeated so its words (the real topic) outweigh
 * the topic words of the earlier question.
 */
export function buildSearchQuery(message: string, history?: Array<{ role: string; content: string }>): string {
  if (!history || history.length === 0 || !isFollowUp(message)) return message;
  const previousUser = [...history].reverse().find((item) => item.role === 'user');
  if (!previousUser) return message;
  return `${previousUser.content.slice(0, 300)} ${message} ${message}`;
}
