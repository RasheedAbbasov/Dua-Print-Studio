import 'dotenv/config';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  GEMINI_VERIFY_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  TEACHER_ACCESS_CODE: z.string().default(''),
  SESSION_SECRET: z.string().default(''),
  DAILY_REQUEST_CAP: z.coerce.number().int().min(1).max(10000).default(50),
  DAILY_TOKEN_CAP: z.coerce.number().int().min(1000).max(50_000_000).default(150000),
  MAX_PROCESS_PER_HOUR: z.coerce.number().int().min(1).max(1000).default(10),
  MAX_UPLOAD_MB: z.coerce.number().min(1).max(20).default(5),
  DATA_DIR: z.string().min(1).default('./data'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  TRUST_CLOUDFLARE: z
    .string()
    .default('false')
    .transform((v) => v.toLowerCase() === 'true' || v === '1'),
  TURNSTILE_SITE_KEY: z.string().default(''),
  TURNSTILE_SECRET_KEY: z.string().default(''),
  QURAN_TRANSLATION_EDITION: z.string().min(1).default('en.sahih'),
});

const parsed = envSchema.parse(process.env);

const isProd = parsed.NODE_ENV === 'production';

if (isProd) {
  const missing: string[] = [];
  if (!parsed.GEMINI_API_KEY) missing.push('GEMINI_API_KEY');
  if (!parsed.TEACHER_ACCESS_CODE || parsed.TEACHER_ACCESS_CODE.length < 6) {
    missing.push('TEACHER_ACCESS_CODE (min 6 chars)');
  }
  if (!parsed.SESSION_SECRET || parsed.SESSION_SECRET.length < 32) {
    missing.push('SESSION_SECRET (min 32 chars)');
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing or insecure required production environment variables: ${missing.join(', ')}`,
    );
  }
} else {
  if (!parsed.TEACHER_ACCESS_CODE) {
    console.warn(
      '[config] TEACHER_ACCESS_CODE is not set. Using dev fallback "bismillah" — set it in .env!',
    );
  }
  if (!parsed.SESSION_SECRET) {
    console.warn(
      '[config] SESSION_SECRET is not set. Generating an ephemeral dev secret (sessions reset on restart).',
    );
  }
  if (!parsed.GEMINI_API_KEY) {
    console.warn(
      '[config] GEMINI_API_KEY is not set. Add it to .env before uploading screenshots.',
    );
  }
}

export const config = {
  port: parsed.PORT,
  nodeEnv: parsed.NODE_ENV,
  isProd,
  geminiApiKey: parsed.GEMINI_API_KEY,
  geminiModel: parsed.GEMINI_MODEL,
  geminiVerifyModel: parsed.GEMINI_VERIFY_MODEL,
  teacherAccessCode: parsed.TEACHER_ACCESS_CODE || 'bismillah',
  sessionSecret: parsed.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  dailyRequestCap: parsed.DAILY_REQUEST_CAP,
  dailyTokenCap: parsed.DAILY_TOKEN_CAP,
  maxProcessPerHour: parsed.MAX_PROCESS_PER_HOUR,
  maxUploadBytes: Math.floor(parsed.MAX_UPLOAD_MB * 1024 * 1024),
  maxUploadMb: parsed.MAX_UPLOAD_MB,
  dataDir: path.resolve(parsed.DATA_DIR),
  trustProxy: parsed.TRUST_PROXY,
  trustCloudflare: parsed.TRUST_CLOUDFLARE,
  turnstileSiteKey: parsed.TURNSTILE_SITE_KEY,
  turnstileSecretKey: parsed.TURNSTILE_SECRET_KEY,
  quranTranslationEdition: parsed.QURAN_TRANSLATION_EDITION,
} as const;
