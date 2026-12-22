import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getClientIp,
  isRequestAuthenticated,
  verifyAccessCode,
  verifyTurnstileToken,
} from '../middleware/auth.js';
import type { UsageGuard } from '../services/usageGuard.js';
import type { RequestHandler } from 'express';

const loginSchema = z.object({
  accessCode: z.string().min(1).max(200),
  rememberDevice: z.boolean().optional().default(true),
  turnstileToken: z.string().max(4096).optional(),
});

export function createAuthRouter(deps: {
  usageGuard: UsageGuard;
  loginLimiter: RequestHandler;
}): Router {
  const router = Router();

  router.get('/me', async (req, res) => {
    const authenticated = isRequestAuthenticated(req, config.sessionSecret);
    if (!authenticated) {
      res.json({
        authenticated: false,
        turnstileSiteKey: config.turnstileSiteKey || undefined,
      });
      return;
    }

    const usage = await deps.usageGuard.getSummary();
    res.json({
      authenticated: true,
      usage,
      turnstileSiteKey: config.turnstileSiteKey || undefined,
    });
  });

  router.post('/login', deps.loginLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter the teacher access code.' });
      return;
    }

    const ip = getClientIp(req, config.trustCloudflare);
    const turnstileOk = await verifyTurnstileToken(
      parsed.data.turnstileToken,
      config.turnstileSecretKey,
      ip,
    );
    if (!turnstileOk) {
      res.status(403).json({ error: 'Verification check failed. Please try again.' });
      return;
    }

    if (!verifyAccessCode(parsed.data.accessCode, config.teacherAccessCode)) {
      res.status(401).json({ error: 'Incorrect access code. Please double-check and try again.' });
      return;
    }

    const { token, maxAgeMs } = createSessionToken(
      config.sessionSecret,
      parsed.data.rememberDevice,
    );

    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProd,
      maxAge: maxAgeMs,
      path: '/',
    });

    const usage = await deps.usageGuard.getSummary();
    res.json({ authenticated: true, usage });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProd,
      path: '/',
    });
    res.json({ ok: true });
  });

  return router;
}
