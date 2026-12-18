import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { HttpError } from '../types';

const TOKEN_ISSUER = 'smartfaq-ai';
const TOKEN_TTL = '8h';

/** Constant-time string comparison that does not leak length. */
export function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signAdminToken(secret: string): string {
  return jwt.sign({ role: 'admin' }, secret, {
    algorithm: 'HS256',
    issuer: TOKEN_ISSUER,
    subject: 'admin',
    expiresIn: TOKEN_TTL,
  });
}

export function verifyAdminToken(token: string, secret: string): boolean {
  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: TOKEN_ISSUER,
      clockTolerance: 5,
    });
    return typeof payload === 'object' && payload !== null && payload.role === 'admin';
  } catch {
    return false;
  }
}

export function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

/** Blocks admin-only routes unless the request has a valid Bearer token. */
export function requireAdmin(jwtSecret: string): RequestHandler {
  return (req, _res, next) => {
    const token = readBearerToken(req.headers.authorization);
    if (!token || !verifyAdminToken(token, jwtSecret)) {
      next(new HttpError(401, 'Your admin session is missing or has expired. Please sign in again.', 'UNAUTHORIZED'));
      return;
    }
    next();
  };
}
