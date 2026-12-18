import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config';
import { buildAnalytics, type AnalyticsRange } from '../lib/analytics';
import { requireAdmin } from '../lib/auth';
import type { JsonStore } from '../lib/store';
import { activityQuerySchema } from '../lib/validate';

const analyticsQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', 'all']).optional(),
});

export function createAnalyticsRouter(store: JsonStore, config: AppConfig, geminiEnabled: boolean): Router {
  const router = Router();
  const adminOnly = requireAdmin(config.jwtSecret);

  router.get('/', adminOnly, async (req, res) => {
    const { range } = analyticsQuerySchema.parse(req.query);
    const [faqs, chats, settings] = await Promise.all([store.listFaqs(), store.getChats(), store.getSettings()]);
    const analytics = buildAnalytics(faqs, chats, settings, (range ?? '30d') as AnalyticsRange, geminiEnabled);
    res.json(analytics);
  });

  router.get('/activity', adminOnly, async (req, res) => {
    const query = activityQuerySchema.parse(req.query);
    const limit = query.limit ?? 100;
    const status = query.status ?? 'all';
    const search = query.search?.toLowerCase() ?? '';
    const chats = (await store.getChats()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const filtered = chats.filter((chat) => {
      if (status === 'answered' && !chat.answered) return false;
      if (status === 'unanswered' && chat.answered) return false;
      if (search && !`${chat.question} ${chat.answer} ${chat.category ?? ''}`.toLowerCase().includes(search)) return false;
      return true;
    });
    res.json({ total: filtered.length, items: filtered.slice(0, limit) });
  });

  return router;
}
