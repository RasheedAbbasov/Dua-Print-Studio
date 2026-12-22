import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export const SESSION_COOKIE_NAME = 'dps_session';
const SHORT_SESSION_MS = 1000 * 60 * 60 * 24; // 1 day
const LONG_SESSION_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

function safeEqualString(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

export function verifyAccessCode(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  return safeEqualString(provided.trim(), expected.trim());
}

export function createSessionToken(
  secret: string,
  rememberDevice: boolean,
  nowMs: number = Date.now(),
): { token: string; maxAgeMs: number } {
  const maxAgeMs = rememberDevice ? LONG_SESSION_MS : SHORT_SESSION_MS;
  const exp = nowMs + maxAgeMs;
  const nonce = crypto.randomBytes(12).toString('base64url');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return {
    token: `${payload}.${sig}`,
    maxAgeMs,
  };
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  nowMs: number = Date.now(),
): boolean {
  if (!token || !secret) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [expStr, nonce, providedSig] = parts;
  if (!expStr || !nonce || !providedSig) return false;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= nowMs) return false;

  const payload = `${expStr}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return safeEqualString(providedSig, expectedSig);
}

export function getClientIp(req: Request, trustCloudflare: boolean): string {
  if (trustCloudflare) {
    const cfIp = req.header('cf-connecting-ip');
    if (cfIp && cfIp.trim().length > 0 && cfIp.trim().length <= 64) {
      return cfIp.trim();
    }
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function isRequestAuthenticated(req: Request, secret: string): boolean {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  return verifySessionToken(token, secret);
}

export function createRequireAuth(secret: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!isRequestAuthenticated(req, secret)) {
      res.status(401).json({ error: 'Please sign in with the teacher access code first.' });
      return;
    }
    next();
  };
}

export async function verifyTurnstileToken(
  token: string | undefined,
  secretKey: string,
  remoteIp: string,
): Promise<boolean> {
  if (!secretKey) return true; // Turnstile disabled
  if (!token) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const form = new URLSearchParams({
      secret: secretKey,
      response: token,
      remoteip: remoteIp,
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
