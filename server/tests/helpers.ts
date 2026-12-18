import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app';
import { loadConfig, type AppConfig } from '../src/config';
import type { GeminiAssistInput, GeminiAssistResult, GeminiAssistant } from '../src/lib/gemini';
import { JsonStore } from '../src/lib/store';

export const TEST_PASSWORD = 'test-admin-password-123';
export const TEST_JWT_SECRET = 'test-jwt-secret-that-is-long-enough-0123456789';

export interface TestContext {
  app: Express;
  config: AppConfig;
  store: JsonStore;
  dir: string;
  dataFile: string;
}

interface TestOptions {
  env?: Record<string, string>;
  gemini?: GeminiAssistant | null;
  seed?: boolean;
  confidenceThreshold?: number;
}

export async function createTestContext(options: TestOptions = {}): Promise<TestContext> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartfaq-test-'));
  const dataFile = path.join(dir, 'db.json');
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    ADMIN_PASSWORD: TEST_PASSWORD,
    JWT_SECRET: TEST_JWT_SECRET,
    DATA_FILE: dataFile,
    RATE_LIMIT_ENABLED: 'false',
    ...options.env,
  };
  const config = loadConfig(env, dir);
  const store = new JsonStore(config.dataFile, {
    confidenceThreshold: options.confidenceThreshold ?? config.confidenceThreshold,
    seed: options.seed !== false,
  });
  await store.init();
  const gemini = options.gemini ?? null;
  const app = createApp(config, { store, gemini });
  return { app, config, store, dir, dataFile: config.dataFile };
}

export function cleanupContext(context: TestContext): void {
  fs.rmSync(context.dir, { recursive: true, force: true });
}

export async function loginAsAdmin(app: Express): Promise<string> {
  const response = await request(app).post('/api/admin/login').send({ password: TEST_PASSWORD });
  if (response.status !== 200 || typeof response.body.token !== 'string') {
    throw new Error(`Admin login failed in test setup (status ${response.status}).`);
  }
  return response.body.token as string;
}

export function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

export interface MockGemini extends GeminiAssistant {
  calls: GeminiAssistInput[];
}

export function createMockGemini(handler: (input: GeminiAssistInput) => GeminiAssistResult | Promise<GeminiAssistResult>): MockGemini {
  const calls: GeminiAssistInput[] = [];
  return {
    model: 'gemini-mock',
    calls,
    async assist(input: GeminiAssistInput): Promise<GeminiAssistResult> {
      calls.push(input);
      return handler(input);
    },
  };
}
