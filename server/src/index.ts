import path from 'node:path';
import dotenv from 'dotenv';
import { createApp } from './app';
import { loadConfig, SERVER_ROOT } from './config';
import { createGeminiAssistant } from './lib/gemini';
import { JsonStore } from './lib/store';

dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

async function main(): Promise<void> {
  const config = loadConfig();
  const store = new JsonStore(config.dataFile, { confidenceThreshold: config.confidenceThreshold });
  await store.init();
  const faqCount = await store.countFaqs();
  const gemini = createGeminiAssistant(config.geminiApiKey, config.geminiModel, config.geminiTimeoutMs);

  const app = createApp(config, { store });

  const server = app.listen(config.port, config.host, () => {
    console.log(`[smartfaq] API ready at http://${config.host}:${config.port}`);
    if (config.isProduction) {
      console.log(`[smartfaq] Admin dashboard: http://${config.host}:${config.port}/admin`);
    } else {
      console.log('[smartfaq] Frontend dev server: http://127.0.0.1:5173');
    }
    console.log(`[smartfaq] FAQs loaded: ${faqCount} | Data file: ${config.dataFile}`);
    console.log(
      gemini
        ? `[smartfaq] Gemini assistance: ON (model ${config.geminiModel})`
        : '[smartfaq] Gemini assistance: OFF (local NLP only). Set GEMINI_API_KEY in server/.env to turn it on.',
    );
    if (config.generatedAdminPassword) {
      console.warn(
        `[smartfaq] ADMIN_PASSWORD is not set. Temporary admin password for this run: ${config.generatedAdminPassword}`,
      );
    }
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[smartfaq] Port ${config.port} is already in use. Stop the other process or set PORT in server/.env.`);
    } else {
      console.error('[smartfaq] Server error:', error.message);
    }
    process.exit(1);
  });

  const shutdown = (signal: string) => {
    console.log(`[smartfaq] ${signal} received. Closing server...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  console.error('[smartfaq] Startup failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
