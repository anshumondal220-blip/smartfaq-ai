import serverless from 'serverless-http';
import { createApp } from './app';
import { loadConfig, type AppConfig } from './config';
import { createGeminiAssistant } from './lib/gemini';
import { JsonStore } from './lib/store';

/**
 * Netlify Function entry point.
 * The API runs as one function behind the /api/* redirect (see netlify.toml).
 * On Netlify, only /tmp is writable, so the JSON database lives there.
 */
const config: AppConfig = loadConfig();
if (!process.env.DATA_FILE) {
  config.dataFile = '/tmp/smartfaq-ai-db.json';
}

const store = new JsonStore(config.dataFile, { confidenceThreshold: config.confidenceThreshold });
const gemini = createGeminiAssistant(config.geminiApiKey, config.geminiModel, config.geminiTimeoutMs);
const app = createApp(config, { store, gemini });

type ServerlessHandler = (event: unknown, context: unknown) => Promise<unknown>;
let handlerPromise: Promise<ServerlessHandler> | null = null;

function getHandler(): Promise<ServerlessHandler> {
  if (!handlerPromise) {
    handlerPromise = store
      .init()
      .then(() => serverless(app) as unknown as ServerlessHandler)
      .catch((error: unknown) => {
        handlerPromise = null;
        throw error;
      });
  }
  return handlerPromise;
}

const FUNCTION_PREFIX = '/.netlify/functions/api';

/** Netlify rewrites send the function path; put back the public /api path for Express. */
function normalizePath(event: unknown): void {
  const ev = event as { path?: string; rawUrl?: string };
  if (typeof ev.path === 'string' && ev.path.startsWith(FUNCTION_PREFIX)) {
    ev.path = '/api' + (ev.path.slice(FUNCTION_PREFIX.length) || '/');
  }
  if (typeof ev.rawUrl === 'string' && ev.rawUrl.startsWith(FUNCTION_PREFIX)) {
    ev.rawUrl = '/api' + (ev.rawUrl.slice(FUNCTION_PREFIX.length) || '/');
  }
}

export const handler = async (event: unknown, context: unknown): Promise<unknown> => {
  normalizePath(event);
  const run = await getHandler();
  return run(event, context);
};
