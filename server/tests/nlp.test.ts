import { describe, expect, it } from 'vitest';
import {
  buildTfIdf,
  buildTfIdfVector,
  cleanText,
  conceptSimilarity,
  cosineSimilarity,
  extractConcepts,
  extractKeywords,
  jaroWinkler,
  stem,
  tokenize,
} from '../src/lib/nlp';

describe('text cleaning and tokenization', () => {
  it('lowercases, removes accents and punctuation, and collapses spaces', () => {
    expect(cleanText('  Hello,   WORLD!! Café  ')).toBe('hello world cafe');
    expect(cleanText("Don't stop — it's 24/7!")).toBe('dont stop its 24 7');
    expect(cleanText('???')).toBe('');
  });

  it('removes stop words and stems content words', () => {
    expect(tokenize('How does the pricing work?')).toEqual(['pric', 'work']);
    expect(tokenize('What is included in the Growth plan?')).toEqual(['includ', 'growth', 'plan']);
    expect(tokenize('the and of to')).toEqual([]);
  });

  it('keeps negations that change the meaning of a question', () => {
    expect(tokenize('Why is the widget not showing?')).toContain('not');
    expect(tokenize('I did not get the reset email')).toContain('not');
  });

  it('stems common word forms to the same token', () => {
    expect(stem('pricing')).toBe(stem('price'));
    expect(stem('charged')).toBe(stem('charge'));
    expect(stem('policies')).toBe('policy');
    expect(stem('plans')).toBe('plan');
    expect(stem('billing')).toBe('bill');
    expect(stem('classes')).toBe('class');
    expect(stem('password')).toBe('password');
  });

  it('extracts frequent meaningful keywords', () => {
    const keywords = extractKeywords('Refund policy for annual plans. Can I get a refund on an annual plan?', 3);
    expect(keywords).toEqual(expect.arrayContaining(['refund', 'annual']));
    expect(keywords.some((keyword) => keyword.startsWith('plan'))).toBe(true);
    expect(keywords).not.toContain('the');
    expect(keywords).toHaveLength(3);
  });
});

describe('TF-IDF and cosine similarity', () => {
  const docs = [
    tokenize('reset a forgotten password'),
    tokenize('pricing and plans for teams'),
    tokenize('install the chat widget on a website'),
  ];
  const model = buildTfIdf(docs);

  function vectorFor(tokens: string[]): Map<string, number> {
    const weights = new Map<string, number>();
    tokens.forEach((token) => weights.set(token, (weights.get(token) ?? 0) + 1));
    return buildTfIdfVector(weights, model);
  }

  it('gives identical text a cosine similarity of 1', () => {
    const a = vectorFor(tokenize('reset my password'));
    const b = vectorFor(tokenize('reset my password'));
    expect(cosineSimilarity(a, b)).toBeCloseTo(1, 5);
  });

  it('ranks related text above unrelated text', () => {
    const query = vectorFor(tokenize('forgot password reset'));
    const related = vectorFor(docs[0]);
    const unrelated = vectorFor(docs[1]);
    expect(cosineSimilarity(query, related)).toBeGreaterThan(cosineSimilarity(query, unrelated));
    expect(cosineSimilarity(query, unrelated)).toBe(0);
  });

  it('handles empty vectors safely', () => {
    expect(cosineSimilarity(new Map(), vectorFor(docs[0]))).toBe(0);
  });

  it('gives rare terms a higher IDF than common terms', () => {
    const shared = model.idf.get('pric') ?? 0;
    const rare = model.idf.get('password') ?? 0;
    expect(rare).toBeGreaterThanOrEqual(shared);
    expect(model.defaultIdf).toBeGreaterThan(0);
  });
});

describe('Jaro-Winkler fuzzy matching', () => {
  it('returns 1 for equal strings and 0 for empty input', () => {
    expect(jaroWinkler('refund', 'refund')).toBe(1);
    expect(jaroWinkler('', 'refund')).toBe(0);
  });

  it('scores close typos high and unrelated words low', () => {
    expect(jaroWinkler('pricng', 'pricing')).toBeGreaterThan(0.9);
    expect(jaroWinkler('pasword', 'password')).toBeGreaterThan(0.9);
    expect(jaroWinkler('refund', 'zebra')).toBeLessThan(0.6);
    expect(jaroWinkler('widget', 'wdiget')).toBeGreaterThan(0.85);
  });
});

describe('semantic concept matching', () => {
  it('maps synonyms to the same concept', () => {
    expect(extractConcepts(tokenize('how much does it cost')).has('price')).toBe(true);
    expect(extractConcepts(tokenize('pricing and fees')).has('price')).toBe(true);
    expect(extractConcepts(tokenize('I forgot my password')).has('password')).toBe(true);
    expect(extractConcepts(tokenize('the weather is nice')).size).toBe(0);
  });

  it('scores related concepts higher than unrelated ones', () => {
    const a = extractConcepts(tokenize('cancel my subscription and get a refund'));
    const b = extractConcepts(tokenize('how do I cancel and ask for money back'));
    const c = extractConcepts(tokenize('install the chat widget'));
    expect(conceptSimilarity(a, b)).toBeGreaterThan(0.5);
    expect(conceptSimilarity(a, c)).toBe(0);
    expect(conceptSimilarity(new Set(), a)).toBe(0);
  });
});
