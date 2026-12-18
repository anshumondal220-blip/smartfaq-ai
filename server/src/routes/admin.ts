import { Router } from 'express';
import type { AppConfig } from '../config';
import { requireAdmin, safeEqual, signAdminToken } from '../lib/auth';
import type { JsonStore } from '../lib/store';
import { loginSchema, settingsSchema } from '../lib/validate';
import { HttpError } from '../types';

export function createAdminRouter(store: JsonStore, config: AppConfig, geminiEnabled: boolean): Router {
  const router = Router();
  const adminOnly = requireAdmin(config.jwtSecret);

  router.post('/login', (req, res) => {
    const { password } = loginSchema.parse(req.body);
    if (!safeEqual(password, config.adminPassword)) {
      throw new HttpError(401, 'That password is not correct. Check the ADMIN_PASSWORD in server/.env.', 'INVALID_CREDENTIALS');
    }
    const token = signAdminToken(config.jwtSecret);
    res.json({ token, expiresIn: '8h' });
  });

  router.get('/me', adminOnly, (_req, res) => {
    res.json({ role: 'admin' });
  });

  router.get('/settings', adminOnly, async (_req, res) => {
    const settings = await store.getSettings();
    res.json({
      ...settings,
      geminiEnabled,
      geminiModel: geminiEnabled ? config.geminiModel : null,
    });
  });

  router.put('/settings', adminOnly, async (req, res) => {
    const input = settingsSchema.parse(req.body);
    const settings = await store.updateSettings({ confidenceThreshold: input.confidenceThreshold });
    res.json({
      ...settings,
      geminiEnabled,
      geminiModel: geminiEnabled ? config.geminiModel : null,
    });
  });

  return router;
}
