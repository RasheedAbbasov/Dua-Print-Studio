import rateLimit from 'express-rate-limit';
import { getClientIp } from './auth.js';

export function createLimiters(opts: { maxProcessPerHour: number; trustCloudflare: boolean }) {
  const keyGenerator = (req: Parameters<typeof getClientIp>[0]) =>
    getClientIp(req, opts.trustCloudflare);

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 8,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    message: {
      error: 'Too many login attempts. Please wait 15 minutes before trying again.',
    },
  });

  const processLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: opts.maxProcessPerHour,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    message: {
      error: `Hourly upload limit reached (${opts.maxProcessPerHour} per hour). Please wait a bit before processing another screenshot.`,
    },
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    message: {
      error: 'Too many requests. Please slow down for a moment.',
    },
  });

  return { loginLimiter, processLimiter, apiLimiter };
}
