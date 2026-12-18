import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { loadConfig } from '../src/config';
import { JsonStore } from '../src/lib/store';
import { auth, cleanupContext, createTestContext, loginAsAdmin, TEST_PASSWORD, type TestContext } from './helpers';

const contexts: TestContext[] = [];
const tempDirs: string[] = [];

async function makeContext(options: Parameters<typeof createTestContext>[0] = {}): Promise<TestContext> {
  const context = await createTestContext(options);
  contexts.push(context);
  return context;
}

beforeAll(() => {
  // Contexts are created inside each test so their state stays isolated.
});

afterAll(() => {
  contexts.forEach(cleanupContext);
  tempDirs.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true }));
});

describe('public endpoints', () => {
  it('GET /api/health reports status, FAQ count, and local-only mode', async () => {
    const { app } = await makeContext();
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.database).toBe('ok');
    expect(response.body.faqCount).toBe(40);
    expect(response.body.geminiEnabled).toBe(false);
    expect(response.body.geminiModel).toBeNull();
  });

  it('GET /api/faqs returns the 40 seeded FAQs with all fields', async () => {
    const { app } = await makeContext();
    const response = await request(app).get('/api/faqs');
    expect(response.status).toBe(200);
    expect(response.body.total).toBe(40);
    expect(response.body.faqs).toHaveLength(40);
    const faq = response.body.faqs.find((item: { id: string }) => item.id === 'faq-010');
    expect(faq).toMatchObject({ id: 'faq-010', category: 'Pricing' });
    expect(typeof faq.question).toBe('string');
    expect(typeof faq.answer).toBe('string');
    expect(Array.isArray(faq.keywords)).toBe(true);
    expect(Number.isNaN(Date.parse(faq.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(faq.updatedAt))).toBe(false);
  });

  it('GET /api/faqs supports search and category filters', async () => {
    const { app } = await makeContext();
    const byCategory = await request(app).get('/api/faqs').query({ category: 'Security' });
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.total).toBe(5);
    expect(byCategory.body.faqs.every((faq: { category: string }) => faq.category === 'Security')).toBe(true);

    const bySearch = await request(app).get('/api/faqs').query({ search: 'refund' });
    expect(bySearch.status).toBe(200);
    expect(bySearch.body.total).toBeGreaterThan(0);
    expect(bySearch.body.faqs.some((faq: { id: string }) => faq.id === 'faq-016')).toBe(true);
    for (const faq of bySearch.body.faqs) {
      const haystack = `${faq.question} ${faq.answer} ${faq.category} ${faq.keywords.join(' ')}`.toLowerCase();
      expect(haystack).toContain('refund');
    }

    const combined = await request(app).get('/api/faqs').query({ search: 'refund', category: 'Accounts' });
    expect(combined.body.total).toBe(0);
    expect(combined.body.faqs).toEqual([]);

    const tooLong = await request(app).get('/api/faqs').query({ search: 'x'.repeat(101) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/faqs/:id returns one FAQ and handles missing or invalid ids', async () => {
    const { app } = await makeContext();
    const found = await request(app).get('/api/faqs/faq-001');
    expect(found.status).toBe(200);
    expect(found.body.faq.id).toBe('faq-001');

    const missing = await request(app).get('/api/faqs/faq-999');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('FAQ_NOT_FOUND');

    const invalid = await request(app).get('/api/faqs/bad%24id');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/categories returns all 8 categories with counts that add up to 40', async () => {
    const { app } = await makeContext();
    const response = await request(app).get('/api/categories');
    expect(response.status).toBe(200);
    const names = response.body.categories.map((item: { name: string }) => item.name);
    expect(names).toEqual(['Products', 'Services', 'Pricing', 'Accounts', 'Password Recovery', 'Technical Support', 'Security', 'Contact']);
    const total = response.body.categories.reduce((sum: number, item: { faqCount: number }) => sum + item.faqCount, 0);
    expect(total).toBe(40);
    const pricing = response.body.categories.find((item: { name: string }) => item.name === 'Pricing');
    expect(pricing.faqCount).toBe(7);
  });

  it('GET /api/suggestions returns starter questions with categories', async () => {
    const { app } = await makeContext();
    const response = await request(app).get('/api/suggestions');
    expect(response.status).toBe(200);
    expect(response.body.suggestions.length).toBeGreaterThanOrEqual(4);
    for (const item of response.body.suggestions) {
      expect(typeof item.id).toBe('string');
      expect(typeof item.question).toBe('string');
      expect(typeof item.category).toBe('string');
    }
  });

  it('GET /api/search finds FAQs by question, keyword, category, and answer text', async () => {
    const { app } = await makeContext();

    const money = await request(app).get('/api/search').query({ q: 'money back' });
    expect(money.status).toBe(200);
    expect(money.body).toMatchObject({ query: 'money back', category: null, limit: 10 });
    expect(money.body.results[0]).toMatchObject({
      faq: { id: 'faq-016' },
      matchedFields: ['keywords'],
    });

    const typo = await request(app).get('/api/search').query({ q: 'passwrod reset' });
    expect(typo.status).toBe(200);
    expect(typo.body.results[0].faq.category).toBe('Password Recovery');

    const pricing = await request(app).get('/api/search').query({ q: 'pricing' });
    expect(pricing.body.results[0].faq.category).toBe('Pricing');

    const limited = await request(app).get('/api/search').query({ q: 'pricing', limit: 2 });
    expect(limited.body.results).toHaveLength(2);
    expect(limited.body.total).toBe(pricing.body.total);
    expect(limited.body.total).toBeGreaterThan(2);

    const filtered = await request(app).get('/api/search').query({ q: 'pricing', category: 'pricing' });
    expect(filtered.body.category).toBe('pricing');
    expect(filtered.body.total).toBeGreaterThan(2);
    expect(filtered.body.results.every((item: { faq: { category: string } }) => item.faq.category === 'Pricing')).toBe(true);

    const unknownCategory = await request(app).get('/api/search').query({ q: 'pricing', category: 'No Such Category' });
    expect(unknownCategory.status).toBe(200);
    expect(unknownCategory.body).toMatchObject({ total: 0, results: [] });

    const none = await request(app).get('/api/search').query({ q: 'xylophone zzz' });
    expect(none.status).toBe(200);
    expect(none.body).toMatchObject({ total: 0, results: [] });
  });

  it('GET /api/search finds a word that appears only in an answer, and validates input', async () => {
    const { app } = await makeContext();
    const token = await loginAsAdmin(app);

    const created = await request(app)
      .post('/api/faqs')
      .set(auth(token))
      .send({
        question: 'How fast does the support team reply?',
        answer: 'We reply to every ticket within four hours and include a xylophone report with the summary.',
        category: 'Services',
        keywords: ['support', 'reply'],
      });
    expect(created.status).toBe(201);

    const answerOnly = await request(app).get('/api/search').query({ q: 'xylophone' });
    expect(answerOnly.status).toBe(200);
    expect(answerOnly.body.total).toBe(1);
    expect(answerOnly.body.results[0]).toMatchObject({
      faq: { id: created.body.faq.id },
      matchedFields: ['answer'],
    });

    const phrase = await request(app).get('/api/search').query({ q: 'How fast does the support team reply?' });
    expect(phrase.body.results[0].faq.id).toBe(created.body.faq.id);
    expect(phrase.body.results[0].score).toBeGreaterThanOrEqual(0.9);

    for (const badQuery of [{}, { q: 'a' }, { q: 'x'.repeat(301) }, { q: 'refund', limit: 0 }, { q: 'refund', limit: 51 }, { q: 'refund', limit: 'two' }, { q: 'refund', extra: 'x' }]) {
      const response = await request(app).get('/api/search').query(badQuery);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('unknown API routes return a JSON 404, not HTML', async () => {
    const { app } = await makeContext();
    const response = await request(app).get('/api/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('malformed JSON gets a clear 400 error', async () => {
    const { app } = await makeContext();
    const response = await request(app).post('/api/chat').set('Content-Type', 'application/json').send('{"message": ');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});

describe('admin login and route protection', () => {
  it('rejects a wrong password and accepts ADMIN_PASSWORD', async () => {
    const { app } = await makeContext();
    const wrong = await request(app).post('/api/admin/login').send({ password: 'not-the-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrong.body.token).toBeUndefined();

    const missing = await request(app).post('/api/admin/login').send({});
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');

    const token = await loginAsAdmin(app);
    const me = await request(app).get('/api/admin/me').set(auth(token));
    expect(me.status).toBe(200);
    expect(me.body.role).toBe('admin');
  });

  it('blocks every admin-only route without a valid token', async () => {
    const { app } = await makeContext();
    const badToken = { Authorization: 'Bearer not.a.real.token' };
    const checks = [
      await request(app).post('/api/faqs').send({ question: 'A valid question?', answer: 'A valid answer with enough text.', category: 'Products' }),
      await request(app).put('/api/faqs/faq-001').send({ question: 'Changed question?' }),
      await request(app).delete('/api/faqs/faq-001'),
      await request(app).post('/api/faqs/import').attach('file', Buffer.from('question,answer,category\nA question?,A valid answer here.,Products\n'), 'faqs.csv'),
      await request(app).get('/api/analytics'),
      await request(app).get('/api/analytics/activity'),
      await request(app).get('/api/admin/settings'),
      await request(app).put('/api/admin/settings').send({ confidenceThreshold: 0.5 }),
      await request(app).get('/api/admin/me').set(badToken),
    ];
    for (const response of checks) {
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('rejects a token signed with another secret or with the wrong role', async () => {
    const { app } = await makeContext();
    const { default: jwt } = await import('jsonwebtoken');
    const wrongSecret = jwt.sign({ role: 'admin' }, 'another-secret-that-is-long-enough-0123456789', {
      issuer: 'smartfaq-ai',
      subject: 'admin',
      expiresIn: '1h',
    });
    const wrongRole = jwt.sign({ role: 'viewer' }, 'test-jwt-secret-that-is-long-enough-0123456789', {
      issuer: 'smartfaq-ai',
      subject: 'admin',
      expiresIn: '1h',
    });
    expect((await request(app).get('/api/admin/me').set(auth(wrongSecret))).status).toBe(401);
    expect((await request(app).get('/api/admin/me').set(auth(wrongRole))).status).toBe(401);
  });
});

describe('FAQ create, update, delete', () => {
  it('creates, updates, searches, and deletes a FAQ, and persists it to disk', async () => {
    const { app, dataFile } = await makeContext();
    const token = await loginAsAdmin(app);

    const created = await request(app)
      .post('/api/faqs')
      .set(auth(token))
      .send({
        question: 'Do you offer a nonprofit discount?',
        answer: 'Yes. Registered nonprofits get an extra 25% off any paid plan. Email sales@smartfaq.ai to apply.',
        category: 'Pricing',
        keywords: 'nonprofit, discount; charity',
      });
    expect(created.status).toBe(201);
    expect(created.body.faq.id).toBe('faq-041');
    expect(created.body.faq.keywords).toEqual(['nonprofit', 'discount', 'charity']);
    expect(created.body.faq.createdAt).toBe(created.body.faq.updatedAt);

    const list = await request(app).get('/api/faqs');
    expect(list.body.total).toBe(41);
    expect(list.body.faqs[0].id).toBe('faq-041');

    const categories = await request(app).get('/api/categories');
    expect(categories.body.categories.find((item: { name: string }) => item.name === 'Pricing').faqCount).toBe(8);

    const search = await request(app).get('/api/faqs').query({ search: 'nonprofit' });
    expect(search.body.faqs.map((faq: { id: string }) => faq.id)).toContain('faq-041');

    // A fresh store on the same file sees the saved FAQ (atomic write worked).
    const reopened = new JsonStore(dataFile);
    await reopened.init();
    expect(await reopened.countFaqs()).toBe(41);
    expect((await reopened.getFaq('faq-041'))?.question).toBe('Do you offer a nonprofit discount?');

    const updated = await request(app)
      .put('/api/faqs/faq-041')
      .set(auth(token))
      .send({ question: 'Do you offer discounts for nonprofits and schools?', keywords: ['nonprofit', 'school'] });
    expect(updated.status).toBe(200);
    expect(updated.body.faq.question).toBe('Do you offer discounts for nonprofits and schools?');
    expect(updated.body.faq.answer).toContain('25%');
    expect(updated.body.faq.keywords).toEqual(['nonprofit', 'school']);
    expect(updated.body.faq.createdAt).toBe(created.body.faq.createdAt);

    const deleted = await request(app).delete('/api/faqs/faq-041').set(auth(token));
    expect(deleted.status).toBe(200);
    expect(deleted.body).toMatchObject({ success: true, id: 'faq-041' });

    const afterDelete = await request(app).get('/api/faqs');
    expect(afterDelete.body.total).toBe(40);
    const deleteAgain = await request(app).delete('/api/faqs/faq-041').set(auth(token));
    expect(deleteAgain.status).toBe(404);
    const updateMissing = await request(app).put('/api/faqs/faq-041').set(auth(token)).send({ question: 'Is this gone now?' });
    expect(updateMissing.status).toBe(404);
  });

  it('validates FAQ input and rejects unknown fields', async () => {
    const { app } = await makeContext();
    const token = await loginAsAdmin(app);
    const invalidPayloads: Array<Record<string, unknown>> = [
      { question: 'Hey', answer: 'A long enough answer for validation.', category: 'Products' },
      { question: 'A valid question?', answer: 'short', category: 'Products' },
      { question: 'A valid question?', answer: 'A long enough answer for validation.', category: 'X' },
      { question: 'A valid question?', answer: 'A long enough answer for validation.', category: 'Products', id: 'faq-999' },
      { question: 'A valid question?', answer: 'A long enough answer for validation.', category: 'Products', isAdmin: true },
      { question: 'x'.repeat(301), answer: 'A long enough answer for validation.', category: 'Products' },
    ];
    for (const payload of invalidPayloads) {
      const response = await request(app).post('/api/faqs').set(auth(token)).send(payload);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(response.body.error.details)).toBe(true);
    }

    const emptyUpdate = await request(app).put('/api/faqs/faq-001').set(auth(token)).send({});
    expect(emptyUpdate.status).toBe(400);

    const invalidId = await request(app).put('/api/faqs/bad%24id').set(auth(token)).send({ question: 'Is this a valid question?' });
    expect(invalidId.status).toBe(400);

    // Nothing was written by the failed requests.
    const list = await request(app).get('/api/faqs');
    expect(list.body.total).toBe(40);
  });

  it('keeps keywords within limits and removes duplicates', async () => {
    const { app } = await makeContext();
    const token = await loginAsAdmin(app);
    const keywords = Array.from({ length: 25 }, (_, index) => `keyword-${index}`);
    const response = await request(app)
      .post('/api/faqs')
      .set(auth(token))
      .send({
        question: 'How many keywords can one FAQ store?',
        answer: 'One FAQ can store up to 15 keywords after cleanup.',
        category: 'Products',
        keywords,
      });
    expect(response.status).toBe(201);
    expect(response.body.faq.keywords).toHaveLength(15);
    expect(response.body.faq.keywords[0]).toBe('keyword-0');
  });
});

describe('CSV export and import', () => {
  it('exports all FAQs as a CSV download', async () => {
    const { app } = await makeContext();
    const response = await request(app).get('/api/faqs/export');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toContain('smartfaq-faqs.csv');
    expect(response.text.charCodeAt(0)).toBe(0xfeff);
    expect(response.text).toContain('question,answer,category,keywords');
    expect(response.text).toContain('How much does SmartFAQ AI cost?');
    expect(response.text).toContain('pricing; price; cost');
  });

  it('imports valid rows, reports invalid rows, and protects the route', async () => {
    const { app } = await makeContext();
    const csv = [
      'question,answer,category,keywords',
      'Do you have a status page?,Yes. Visit status.smartfaq.ai for live system health.,Technical Support,status page; uptime',
      'Is there a community forum?,Yes. The community forum is at community.smartfaq.ai for all customers.,Services,forum; community',
      'Bad row,Too short,Products,',
    ].join('\n');

    const unauth = await request(app).post('/api/faqs/import').attach('file', Buffer.from(csv), 'faqs.csv');
    expect(unauth.status).toBe(401);

    const token = await loginAsAdmin(app);
    const imported = await request(app).post('/api/faqs/import').set(auth(token)).attach('file', Buffer.from(csv), 'faqs.csv');
    expect(imported.status).toBe(201);
    expect(imported.body.imported).toBe(2);
    expect(imported.body.skipped).toBe(1);
    expect(imported.body.totalRows).toBe(3);
    expect(imported.body.errors).toHaveLength(1);
    expect(imported.body.errors[0].row).toBe(4);
    expect(imported.body.errors[0].message).toContain('answer');

    const list = await request(app).get('/api/faqs');
    expect(list.body.total).toBe(42);
    const forum = list.body.faqs.find((faq: { question: string }) => faq.question === 'Is there a community forum?');
    expect(forum.keywords).toEqual(['forum', 'community']);
    expect(forum.category).toBe('Services');
  });

  it('rejects empty files, wrong headers, files with no valid rows, and files over 500 rows', async () => {
    const { app } = await makeContext();
    const token = await loginAsAdmin(app);

    const upload = (content: string, filename = 'faqs.csv') =>
      request(app).post('/api/faqs/import').set(auth(token)).attach('file', Buffer.from(content), filename);

    const noFile = await request(app).post('/api/faqs/import').set(auth(token));
    expect(noFile.status).toBe(400);
    expect(noFile.body.error.code).toBe('NO_FILE');

    const empty = await upload('');
    expect(empty.status).toBe(400);

    const wrongHeader = await upload('q,a,c\nWhat is this?,A long enough answer here.,Products\n');
    expect(wrongHeader.status).toBe(400);
    expect(wrongHeader.body.error.message).toContain('question, answer, category');

    const headerOnly = await upload('question,answer,category,keywords\n');
    expect(headerOnly.status).toBe(400);

    const onlyInvalid = await upload('question,answer,category\nShort,Too short,Products\n');
    expect(onlyInvalid.status).toBe(400);
    expect(onlyInvalid.body.error.code).toBe('IMPORT_FAILED');
    expect(onlyInvalid.body.error.details.errors).toHaveLength(1);

    const rows = Array.from({ length: 501 }, (_, index) => `Question number ${index}?,This is a valid answer for row ${index}.,Products,k${index}`).join('\n');
    const tooMany = await upload(`question,answer,category,keywords\n${rows}\n`);
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.message).toContain('500');

    const list = await request(app).get('/api/faqs');
    expect(list.body.total).toBe(40);
  });
});

describe('settings and analytics', () => {
  it('reads and updates the confidence threshold', async () => {
    const { app } = await makeContext();
    const token = await loginAsAdmin(app);

    const initial = await request(app).get('/api/admin/settings').set(auth(token));
    expect(initial.status).toBe(200);
    expect(initial.body).toMatchObject({ confidenceThreshold: 0.45, geminiEnabled: false, geminiModel: null });

    const updated = await request(app).put('/api/admin/settings').set(auth(token)).send({ confidenceThreshold: 0.6 });
    expect(updated.status).toBe(200);
    expect(updated.body.confidenceThreshold).toBe(0.6);

    const fetched = await request(app).get('/api/admin/settings').set(auth(token));
    expect(fetched.body.confidenceThreshold).toBe(0.6);

    for (const bad of [{ confidenceThreshold: 0.95 }, { confidenceThreshold: 0.1 }, { confidenceThreshold: 'high' }, { confidenceThreshold: 0.5, extra: true }, {}]) {
      const response = await request(app).put('/api/admin/settings').set(auth(token)).send(bad);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('builds analytics from real chat logs', async () => {
    const { app } = await makeContext();
    const token = await loginAsAdmin(app);

    const empty = await request(app).get('/api/analytics').set(auth(token));
    expect(empty.status).toBe(200);
    expect(empty.body.totals).toMatchObject({ faqs: 40, questions: 0, answered: 0, unanswered: 0, successRate: 0, avgResponseMs: 0 });
    expect(empty.body.daily).toHaveLength(30);
    expect(empty.body.popularQuestions).toEqual([]);
    expect(empty.body.categoryStats).toHaveLength(8);

    const first = await request(app).post('/api/chat').send({ message: 'How much does SmartFAQ AI cost?' });
    expect(first.status).toBe(200);
    await request(app).post('/api/chat').send({ message: 'How do I reset my password?' });
    await request(app).post('/api/chat').send({ message: 'How do I reset my password?' });
    await request(app).post('/api/chat').send({ message: 'Do you have a moon base on Mars?' });

    const analytics = await request(app).get('/api/analytics').query({ range: '7d' }).set(auth(token));
    expect(analytics.status).toBe(200);
    expect(analytics.body.range).toBe('7d');
    expect(analytics.body.daily).toHaveLength(7);
    expect(analytics.body.totals).toMatchObject({ faqs: 40, questions: 4, answered: 3, unanswered: 1, successRate: 75 });
    expect(analytics.body.totals.avgResponseMs).toBeGreaterThan(0);
    expect(analytics.body.sources).toEqual({ nlp: 3, gemini: 0, none: 1 });

    expect(analytics.body.popularQuestions[0]).toMatchObject({ count: 2, answeredCount: 2, category: 'Password Recovery' });
    expect(analytics.body.unansweredQuestions).toHaveLength(1);
    expect(analytics.body.unansweredQuestions[0].question).toBe('Do you have a moon base on Mars?');
    expect(analytics.body.unansweredQuestions[0].category).toBeNull();

    const pricing = analytics.body.categoryStats.find((item: { category: string }) => item.category === 'Pricing');
    expect(pricing).toMatchObject({ faqs: 7, questions: 1, answered: 1, unanswered: 0 });
    const password = analytics.body.categoryStats.find((item: { category: string }) => item.category === 'Password Recovery');
    expect(password).toMatchObject({ questions: 2, answered: 2, unanswered: 0 });

    expect(analytics.body.recentActivity).toHaveLength(4);
    expect(analytics.body.recentActivity[0].question).toBe('Do you have a moon base on Mars?');
    expect(analytics.body.recentActivity[0].answer).not.toContain('How much');

    const allTime = await request(app).get('/api/analytics').query({ range: 'all' }).set(auth(token));
    expect(allTime.status).toBe(200);
    expect(allTime.body.totals.questions).toBe(4);
    expect(allTime.body.daily.length).toBeGreaterThanOrEqual(1);

    const badRange = await request(app).get('/api/analytics').query({ range: '365d' }).set(auth(token));
    expect(badRange.status).toBe(400);
  });

  it('lists chat activity with status, search, and limit filters', async () => {
    const { app } = await makeContext();
    const token = await loginAsAdmin(app);
    await request(app).post('/api/chat').send({ message: 'How much does SmartFAQ AI cost?' });
    await request(app).post('/api/chat').send({ message: 'How do I install the chat widget on my website?' });
    await request(app).post('/api/chat').send({ message: 'Tell me about alien spaceships please' });

    const all = await request(app).get('/api/analytics/activity').set(auth(token));
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.items).toHaveLength(3);
    expect(all.body.items[0].question).toBe('Tell me about alien spaceships please');
    expect(all.body.items[0].sessionId).toBeTruthy();

    const unanswered = await request(app).get('/api/analytics/activity').set(auth(token)).query({ status: 'unanswered' });
    expect(unanswered.body.total).toBe(1);
    expect(unanswered.body.items[0].answered).toBe(false);

    const answered = await request(app).get('/api/analytics/activity').set(auth(token)).query({ status: 'answered' });
    expect(answered.body.total).toBe(2);
    expect(answered.body.items.every((item: { answered: boolean }) => item.answered)).toBe(true);

    const searched = await request(app).get('/api/analytics/activity').set(auth(token)).query({ search: 'widget' });
    expect(searched.body.total).toBe(1);
    expect(searched.body.items[0].category).toBe('Technical Support');

    const limited = await request(app).get('/api/analytics/activity').set(auth(token)).query({ limit: 1 });
    expect(limited.body.total).toBe(3);
    expect(limited.body.items).toHaveLength(1);

    const badLimit = await request(app).get('/api/analytics/activity').set(auth(token)).query({ limit: 0 });
    expect(badLimit.status).toBe(400);
  });
});

describe('database error handling and configuration', () => {
  it('returns a safe 503 JSON error when the database file is damaged', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartfaq-corrupt-'));
    tempDirs.push(dir);
    const dataFile = path.join(dir, 'db.json');
    fs.writeFileSync(dataFile, '{ this is not valid json', 'utf8');
    const config = loadConfig(
      { NODE_ENV: 'test', ADMIN_PASSWORD: TEST_PASSWORD, JWT_SECRET: 'test-jwt-secret-that-is-long-enough-0123456789', DATA_FILE: dataFile, RATE_LIMIT_ENABLED: 'false' },
      dir,
    );
    const store = new JsonStore(dataFile);
    const app = createApp(config, { store, gemini: null });

    const list = await request(app).get('/api/faqs');
    expect(list.status).toBe(503);
    expect(list.body.error.code).toBe('DATABASE_ERROR');
    expect(list.body.error.message).not.toContain('json');
    expect(JSON.stringify(list.body)).not.toContain('at Object');

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(503);
    expect(health.body.status).toBe('degraded');
    expect(health.body.database).toBe('error');
  });

  it('requires ADMIN_PASSWORD and a long JWT_SECRET in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40) }).adminPassword).toThrow(/ADMIN_PASSWORD/);
    expect(() => loadConfig({ NODE_ENV: 'production', ADMIN_PASSWORD: 'secret' })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ NODE_ENV: 'production', ADMIN_PASSWORD: 'secret', JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
    const config = loadConfig({ NODE_ENV: 'production', ADMIN_PASSWORD: 'secret', JWT_SECRET: 'x'.repeat(40) });
    expect(config.isProduction).toBe(true);
    expect(config.rateLimitEnabled).toBe(true);
  });

  it('generates a temporary dev password when none is set', () => {
    const config = loadConfig({ NODE_ENV: 'development' });
    expect(config.adminPassword.length).toBeGreaterThan(8);
    expect(config.generatedAdminPassword).toBe(config.adminPassword);
    expect(config.jwtSecret.length).toBeGreaterThanOrEqual(32);
  });
});
