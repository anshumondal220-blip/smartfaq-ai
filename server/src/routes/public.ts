import { Router } from 'express';
import type { AppConfig } from '../config';
import { DEFAULT_SEARCH_LIMIT, searchFaqs } from '../lib/search';
import type { JsonStore } from '../lib/store';
import { searchQuerySchema } from '../lib/validate';

export function createPublicRouter(store: JsonStore, config: AppConfig, geminiEnabled: boolean): Router {
  const router = Router();

  router.get('/health', async (_req, res) => {
    let faqCount = 0;
    let database = 'ok';
    try {
      faqCount = await store.countFaqs();
    } catch {
      database = 'error';
    }
    res.status(database === 'ok' ? 200 : 503).json({
      status: database === 'ok' ? 'ok' : 'degraded',
      database,
      faqCount,
      geminiEnabled,
      geminiModel: geminiEnabled ? config.geminiModel : null,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  // Public: search every FAQ by any word or phrase in the question, answer, category, or keywords.
  router.get('/search', async (req, res) => {
    const query = searchQuerySchema.parse(req.query);
    const limit = query.limit ?? DEFAULT_SEARCH_LIMIT;
    const faqs = await store.listFaqs();
    const { total, results } = searchFaqs(faqs, query.q, { limit, category: query.category });
    res.json({ query: query.q, category: query.category ?? null, limit, total, results });
  });

  router.get('/categories', async (_req, res) => {
    const categories = await store.getCategories();
    res.json({ categories });
  });

  router.get('/suggestions', async (_req, res) => {
    const questions = await store.getSuggestionQuestions(6);
    res.json({ suggestions: questions });
  });

  return router;
}
