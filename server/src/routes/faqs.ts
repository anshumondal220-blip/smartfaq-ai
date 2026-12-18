import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { AppConfig } from '../config';
import { requireAdmin } from '../lib/auth';
import { MAX_CSV_BYTES, parseFaqCsv, toFaqCsv } from '../lib/csv';
import type { JsonStore } from '../lib/store';
import { faqCreateSchema, faqIdSchema, faqUpdateSchema } from '../lib/validate';
import { HttpError } from '../types';

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CSV_BYTES, files: 1 },
});

export function createFaqRouter(store: JsonStore, config: AppConfig): Router {
  const router = Router();
  const adminOnly = requireAdmin(config.jwtSecret);

  // Public: list all FAQs, with optional search and category filters.
  router.get('/', async (req, res) => {
    const query = listQuerySchema.parse(req.query);
    const faqs = await store.listFaqs({ search: query.search, category: query.category });
    res.json({ faqs, total: faqs.length });
  });

  // Public: export all FAQs as CSV.
  router.get('/export', async (_req, res) => {
    const faqs = await store.listFaqs();
    const csv = toFaqCsv(faqs);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="smartfaq-faqs.csv"');
    res.send(`\uFEFF${csv}`);
  });

  // Admin: import FAQs from CSV.
  router.post('/import', adminOnly, upload.single('file'), async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose a CSV file to import.', 'NO_FILE');
    const parsed = parseFaqCsv(req.file.buffer);
    if (parsed.valid.length === 0) {
      throw new HttpError(400, 'No valid FAQ rows were found in the CSV file.', 'IMPORT_FAILED', {
        errors: parsed.errors,
        totalRows: parsed.totalRows,
      });
    }
    const result = await store.importFaqs(parsed.valid);
    res.status(201).json({
      imported: result.imported.length,
      skipped: parsed.errors.length + result.skipped,
      totalRows: parsed.totalRows,
      errors: parsed.errors,
      faqs: result.imported,
    });
  });

  router.get('/:id', async (req, res) => {
    const id = faqIdSchema.parse(req.params.id);
    const faq = await store.getFaq(id);
    if (!faq) throw new HttpError(404, 'FAQ not found.', 'FAQ_NOT_FOUND');
    res.json({ faq });
  });

  // Admin: create a FAQ.
  router.post('/', adminOnly, async (req, res) => {
    const input = faqCreateSchema.parse(req.body);
    const faq = await store.createFaq({
      question: input.question,
      answer: input.answer,
      category: input.category,
      keywords: input.keywords,
    });
    res.status(201).json({ faq });
  });

  // Admin: update a FAQ.
  router.put('/:id', adminOnly, async (req, res) => {
    const id = faqIdSchema.parse(req.params.id);
    if (typeof req.body !== 'object' || req.body === null || Object.keys(req.body).length === 0) {
      throw new HttpError(400, 'Provide at least one field to update.', 'VALIDATION_ERROR');
    }
    const input = faqUpdateSchema.parse(req.body);
    const faq = await store.updateFaq(id, input);
    if (!faq) throw new HttpError(404, 'FAQ not found.', 'FAQ_NOT_FOUND');
    res.json({ faq });
  });

  // Admin: delete a FAQ.
  router.delete('/:id', adminOnly, async (req, res) => {
    const id = faqIdSchema.parse(req.params.id);
    const deleted = await store.deleteFaq(id);
    if (!deleted) throw new HttpError(404, 'FAQ not found.', 'FAQ_NOT_FOUND');
    res.json({ success: true, id });
  });

  return router;
}

