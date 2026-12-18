import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface AppConfig {
  env: string;
  isProduction: boolean;
  host: string;
  port: number;
  adminPassword: string;
  generatedAdminPassword?: string;
  jwtSecret: string;
  geminiApiKey: string;
  geminiModel: string;
  confidenceThreshold: number;
  geminiAssistThreshold: number;
  geminiTimeoutMs: number;
  dataFile: string;
  clientDist: string;
  clientOrigin: string;
  trustProxy: boolean | number;
  rateLimitEnabled: boolean;
  apiRateLimitMax: number;
  chatRateLimitMax: number;
  loginRateLimitMax: number;
}

function getModuleDir(): string {
  try {
    return path.dirname(fileURLToPath(import.meta.url));
  } catch {
    // Bundled as CommonJS (Netlify Function): use the bundle folder.
    return typeof __dirname === 'string' ? __dirname : process.cwd();
  }
}

const moduleDir = getModuleDir();

/** Project `server` folder, both in dev (src/config.ts) and in build (dist/index.js). */
export const SERVER_ROOT = path.resolve(moduleDir, '..');

function toNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseTrustProxy(value: string | undefined, isProduction: boolean): boolean | number {
  if (!value) return isProduction ? 1 : false;
  if (value === 'true') return true;
  if (value === 'false') return false;
  const hops = Number(value);
  return Number.isInteger(hops) && hops >= 0 ? hops : false;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, serverRoot = SERVER_ROOT): AppConfig {
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  const isProduction = nodeEnv === 'production';

  let adminPassword = env.ADMIN_PASSWORD?.trim() ?? '';
  let jwtSecret = env.JWT_SECRET?.trim() ?? '';
  let generatedAdminPassword: string | undefined;

  if (isProduction) {
    if (!adminPassword) {
      throw new Error('ADMIN_PASSWORD is required in production. Set it in server/.env.');
    }
    if (jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters in production. Set it in server/.env.');
    }
  } else {
    if (!adminPassword) {
      generatedAdminPassword = crypto.randomBytes(9).toString('base64url');
      adminPassword = generatedAdminPassword;
    }
    if (!jwtSecret) {
      jwtSecret = crypto.randomBytes(32).toString('hex');
    }
  }

  const dataFile = env.DATA_FILE?.trim()
    ? path.resolve(serverRoot, env.DATA_FILE.trim())
    : path.join(serverRoot, 'data', 'db.json');
  const clientDist = env.CLIENT_DIST?.trim()
    ? path.resolve(serverRoot, env.CLIENT_DIST.trim())
    : path.resolve(serverRoot, '..', 'client', 'dist');

  return {
    env: nodeEnv,
    isProduction,
    host: env.HOST?.trim() || '127.0.0.1',
    port: Math.floor(clamp(toNumber(env.PORT, 4000), 1, 65535)),
    adminPassword,
    generatedAdminPassword,
    jwtSecret,
    geminiApiKey: env.GEMINI_API_KEY?.trim() ?? '',
    geminiModel: env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash',
    confidenceThreshold: clamp(toNumber(env.CONFIDENCE_THRESHOLD, 0.45), 0.2, 0.9),
    geminiAssistThreshold: clamp(toNumber(env.GEMINI_ASSIST_THRESHOLD, 0.7), 0.2, 1),
    geminiTimeoutMs: Math.floor(clamp(toNumber(env.GEMINI_TIMEOUT_MS, 15000), 1000, 60000)),
    dataFile,
    clientDist,
    clientOrigin: env.CLIENT_ORIGIN?.trim() ?? '',
    trustProxy: parseTrustProxy(env.TRUST_PROXY?.trim(), isProduction),
    rateLimitEnabled: env.RATE_LIMIT_ENABLED !== 'false',
    apiRateLimitMax: Math.floor(clamp(toNumber(env.API_RATE_LIMIT_MAX, 600), 10, 100000)),
    chatRateLimitMax: Math.floor(clamp(toNumber(env.CHAT_RATE_LIMIT_MAX, 30), 1, 10000)),
    loginRateLimitMax: Math.floor(clamp(toNumber(env.LOGIN_RATE_LIMIT_MAX, 10), 1, 1000)),
  };
}
