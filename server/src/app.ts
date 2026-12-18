import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import { ZodError } from 'zod';
import { loadConfig, type AppConfig } from './config';
import { CsvFormatError } from './lib/csv';
import { createGeminiAssistant, type GeminiAssistant } from './lib/gemini';
import { JsonStore } from './lib/store';
import { formatZodErrors, firstZodMessage } from './lib/validate';
import { createAdminRouter } from './routes/admin';
import { createAnalyticsRouter } from './routes/analytics';
import { createChatRouter } from './routes/chat';
import { createFaqRouter } from './routes/faqs';
import { createPublicRouter } from './routes/public';
import { DatabaseError, HttpError } from './types';

export interface AppDependencies {
  /** Inject a prepared store (used by tests). */
  store?: JsonStore;
  /** Inject a Gemini assistant, or null to force local-only mode (used by tests). */
  gemini?: GeminiAssistant | null;
}

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

function rateLimitHandler(_req: Request, res: Response): void {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a few minutes and try again.',
    },
  });
}

export function createApp(config: AppConfig, deps: AppDependencies = {}): Express {
  const store =
    deps.store ??
    new JsonStore(config.dataFile, {
      confidenceThreshold: config.confidenceThreshold,
    });
  const gemini =
    deps.gemini === undefined
      ? createGeminiAssistant(config.geminiApiKey, config.geminiModel, config.geminiTimeoutMs)
      : deps.gemini;
  const geminiEnabled = Boolean(gemini);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              fontSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
              frameAncestors: ["'self'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
      strictTransportSecurity: config.isProduction ? { maxAge: 15552000, includeSubDomains: true } : false,
    }),
  );

  if (config.clientOrigin) {
    app.use(
      cors({
        origin: config.clientOrigin,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        maxAge: 600,
      }),
    );
  }

  app.use(express.json({ limit: '100kb' }));

  const skipLimits = () => !config.rateLimitEnabled;
  const apiLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit: config.apiRateLimitMax,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: skipLimits,
    handler: rateLimitHandler,
  });
  const chatLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit: config.chatRateLimitMax,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: skipLimits,
    handler: rateLimitHandler,
  });
  const loginLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit: config.loginRateLimitMax,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: skipLimits,
    handler: rateLimitHandler,
  });

  app.use('/api', apiLimiter);
  app.use('/api', createPublicRouter(store, config, geminiEnabled));
  app.use('/api/faqs', createFaqRouter(store, config));
  app.use('/api/chat', chatLimiter, createChatRouter(store, config, gemini));
  app.use('/api/admin', loginLimiter, createAdminRouter(store, config, geminiEnabled));
  app.use('/api/analytics', createAnalyticsRouter(store, config, geminiEnabled));

  // Unknown API routes return JSON, never the SPA page.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API route not found.' } });
  });

  // Serve the built frontend in production (or whenever client/dist exists).
  if (fs.existsSync(config.clientDist)) {
    app.use(
      express.static(config.clientDist, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/[\\/]assets[\\/]/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      res.sendFile(path.join(config.clientDist, 'index.html'));
    });
  }

  // Central error handler: every error becomes a safe JSON response.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    if (err instanceof HttpError) {
      res.status(err.status).json({
        error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) },
      });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: firstZodMessage(err),
          details: formatZodErrors(err),
        },
      });
      return;
    }
    if (err instanceof CsvFormatError) {
      res.status(400).json({ error: { code: 'INVALID_CSV', message: err.message } });
      return;
    }
    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      res.status(tooLarge ? 413 : 400).json({
        error: {
          code: tooLarge ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR',
          message: tooLarge ? 'The CSV file must be 2 MB or smaller.' : 'The file upload failed. Send one CSV file in the "file" field.',
        },
      });
      return;
    }
    const maybeBodyError = err as { type?: string; status?: number };
    if (maybeBodyError?.type === 'entity.parse.failed') {
      res.status(400).json({ error: { code: 'INVALID_JSON', message: 'The request body must be valid JSON.' } });
      return;
    }
    if (maybeBodyError?.type === 'entity.too.large' || maybeBodyError?.status === 413) {
      res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' } });
      return;
    }
    if (err instanceof DatabaseError) {
      console.error('[api] Database error:', err.message, err.cause instanceof Error ? err.cause.message : '');
      res.status(503).json({
        error: {
          code: 'DATABASE_ERROR',
          message: 'The FAQ database is unavailable right now. Please try again in a moment.',
        },
      });
      return;
    }

    console.error('[api] Unexpected error:', err instanceof Error ? err.message : 'unknown error');
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server. Please try again.' },
    });
  });

  return app;
}

export { loadConfig };
