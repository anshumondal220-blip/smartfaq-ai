import { describe, expect, it } from 'vitest';
import { createSeedFaqs } from '../src/data/faqs.seed';
import { buildSearchQuery, FaqMatcher, isFollowUp } from '../src/lib/matcher';

const faqs = createSeedFaqs();
const matcher = new FaqMatcher(faqs);

function topId(query: string): string {
  return matcher.match(query)[0]?.faq.id ?? '';
}

describe('seed FAQ data', () => {
  it('contains 40 FAQs with unique ids and all required fields', () => {
    expect(faqs).toHaveLength(40);
    expect(new Set(faqs.map((faq) => faq.id)).size).toBe(40);
    expect(new Set(faqs.map((faq) => faq.category)).size).toBe(8);
    for (const faq of faqs) {
      expect(faq.question.length).toBeGreaterThan(5);
      expect(faq.answer.length).toBeGreaterThan(20);
      expect(faq.keywords.length).toBeGreaterThan(0);
      expect(Number.isNaN(Date.parse(faq.createdAt))).toBe(false);
      expect(Number.isNaN(Date.parse(faq.updatedAt))).toBe(false);
    }
  });
});

describe('FaqMatcher ranking', () => {
  it('returns an exact match with a score of 1', () => {
    const results = matcher.match('How much does SmartFAQ AI cost?');
    expect(results[0].faq.id).toBe('faq-010');
    expect(results[0].exact).toBe(true);
    expect(results[0].score).toBe(1);
  });

  it('matches differently worded pricing questions using synonyms and keywords', () => {
    expect(topId('What does it cost?')).toBe('faq-010');
    expect(topId('pricing')).toBe('faq-010');
    expect(topId('How much is the Growth plan?')).toBe('faq-012');
    expect(topId('What is the price of Scale?')).toBe('faq-013');
  });

  it('matches password and account questions', () => {
    expect(topId('I forgot my password and cannot sign in')).toBe('faq-022');
    expect(topId('How can I reset my password?')).toBe('faq-022');
    expect(topId('My account is locked after too many attempts')).toBe('faq-024');
    expect(topId('How do I create an account?')).toBe('faq-017');
  });

  it('matches cancel and refund questions', () => {
    expect(topId('I need to cancel my subscription and get my money back')).toBe('faq-016');
    expect(topId('Can I get a refund?')).toBe('faq-016');
    expect(topId('What happens if I downgrade my plan?')).toBe('faq-016');
  });

  it('matches technical, security, and contact questions', () => {
    expect(topId('How do I install the chat widget on my website?')).toBe('faq-027');
    expect(topId('my widget is missing from my site')).toBe('faq-028');
    expect(topId('Do you train AI on my data?')).toBe('faq-033');
    expect(topId('How can I contact a human?')).toBe('faq-037');
    expect(topId('Is the service down?')).toBe('faq-036');
  });

  it('handles misspelled questions with fuzzy matching', () => {
    const results = matcher.match('how do i resett my pasword');
    expect(results[0].faq.id).toBe('faq-022');
    expect(results[0].fuzzy).toBeGreaterThan(0.85);
    expect(results[0].score).toBeGreaterThan(0.45);
    expect(matcher.match('pricng')[0].faq.id).toBe('faq-010');
  });

  it('gives unknown questions a low score', () => {
    const results = matcher.match('What is the capital of France?');
    expect(results.length).toBe(40);
    expect(results[0].score).toBeLessThan(0.45);
    expect(results[0].exact).toBe(false);
  });

  it('returns an empty list for an empty knowledge base or empty query', () => {
    expect(new FaqMatcher([]).match('pricing')).toEqual([]);
    expect(Math.max(...matcher.match('the and of').map((result) => result.score))).toBe(0);
  });

  it('returns all FAQs sorted from best to worst and respects the limit', () => {
    const all = matcher.match('How do I reset my password?');
    expect(all).toHaveLength(40);
    for (let index = 1; index < all.length; index += 1) {
      expect(all[index - 1].score).toBeGreaterThanOrEqual(all[index].score);
    }
    expect(matcher.match('How do I reset my password?', 3)).toHaveLength(3);
  });

  it('keeps UI-only fields out of scoring decisions (new FAQ ranks first for its own question)', () => {
    const custom = {
      id: 'faq-041',
      question: 'Do you offer a nonprofit discount?',
      answer: 'Yes, registered nonprofits get an extra 25% off. Contact sales@smartfaq.ai.',
      category: 'Pricing',
      keywords: ['nonprofit', 'discount', 'charity'],
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const customMatcher = new FaqMatcher([...faqs, custom]);
    expect(customMatcher.match('Do you offer a nonprofit discount?')[0].faq.id).toBe('faq-041');
    expect(customMatcher.match('charity discount')[0].faq.id).toBe('faq-041');
  });
});

describe('follow-up detection and contextual queries', () => {
  it('detects follow-up messages', () => {
    expect(isFollowUp('What about Scale?')).toBe(true);
    expect(isFollowUp('How about the Enterprise plan?')).toBe(true);
    expect(isFollowUp('Is it free?')).toBe(true);
    expect(isFollowUp('And for nonprofits?')).toBe(true);
    expect(isFollowUp('Can I do that for free?')).toBe(true);
  });

  it('does not treat full standalone questions as follow-ups', () => {
    expect(isFollowUp('How much does the Growth plan cost?')).toBe(false);
    expect(isFollowUp('What is SmartFAQ AI?')).toBe(false);
    expect(isFollowUp('How do I reset my password?')).toBe(false);
    expect(isFollowUp('')).toBe(false);
  });

  it('joins a follow-up with the previous user question', () => {
    const history = [
      { role: 'user', content: 'How do I import and export my FAQs with CSV?' },
      { role: 'assistant', content: 'Open Admin, then FAQs...' },
    ];
    const query = buildSearchQuery('Can I do that for free?', history);
    expect(query).toContain('import and export');
    expect(query).toContain('Can I do that for free?');
  });

  it('leaves standalone questions and missing history unchanged', () => {
    expect(buildSearchQuery('Can I do that for free?', [])).toBe('Can I do that for free?');
    expect(buildSearchQuery('What is the pricing?', [{ role: 'user', content: 'unrelated' }])).toBe('What is the pricing?');
  });

  it('uses history to pick the right FAQ for a follow-up', () => {
    const history = [
      { role: 'user', content: 'How do I import and export my FAQs with CSV?' },
      { role: 'assistant', content: 'Open Admin, then FAQs, and choose Import CSV or Export CSV.' },
    ];
    const withHistory = matcher.match(buildSearchQuery('Can I do that for free?', history))[0];
    const withoutHistory = matcher.match('Can I do that for free?')[0];
    expect(withHistory.faq.id).toBe('faq-030');
    expect(withoutHistory.faq.id).not.toBe('faq-030');
  });
});
