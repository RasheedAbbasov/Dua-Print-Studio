import crypto from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  DEFAULT_LANGUAGE,
  getLanguageOption,
  type DuaRecord,
  type ProcessResponse,
  type RecheckResponse,
  type TranslationLanguage,
} from '../../shared/types.js';
import { config } from '../config.js';
import { hashTextKey, ImageValidationError, validateImageBuffer } from '../services/imageCheck.js';
import { lookupCanonicalQuran } from '../services/quranApi.js';
import {
  extractDuaFromImage,
  extractDuaFromText,
  recheckEditedDua,
  verifyDuaAndTranslation,
  type ExtractionDraft,
} from '../services/geminiService.js';
import type { JsonStore } from '../services/storage.js';
import { BudgetExceededError, type UsageGuard } from '../services/usageGuard.js';

const ESTIMATED_IMAGE_PROCESS_TOKENS = 4200;
const ESTIMATED_TEXT_PROCESS_TOKENS = 2200;
const ESTIMATED_RECHECK_TOKENS = 1200;

const languageSchema = z.enum(['tr', 'en', 'az', 'ru', 'ur', 'fr', 'id']);

const processTextSchema = z.object({
  text: z.string().min(3, 'Please paste the dua text first.').max(3000),
  language: languageSchema.optional().default(DEFAULT_LANGUAGE),
});

const quranRefSchema = z.object({
  surah: z.number().int().min(1).max(114),
  startAyah: z.number().int().min(1).max(286),
  endAyah: z.number().int().min(1).max(286),
  surahName: z.string().max(100).optional(),
});

const recheckSchema = z.object({
  arabic: z.string().min(1).max(4000),
  translation: z.string().min(1).max(4000),
  transliteration: z.string().max(4000).default(''),
  sourceLabel: z.string().max(200).default('General Dua'),
  existingImageTranslation: z.string().max(4000).optional(),
  quranRef: quranRefSchema.optional(),
  language: languageSchema.optional().default(DEFAULT_LANGUAGE),
});

const saveLibrarySchema = z.object({
  id: z.string().min(1).max(100),
  imageHash: z.string().max(128).optional(),
  translationLanguage: languageSchema.optional(),
  title: z.string().min(1).max(180),
  occasion: z.string().max(200).optional(),
  arabic: z.string().min(1).max(6000),
  transliteration: z.string().max(6000),
  translation: z.string().min(1).max(6000),
  existingImageTranslation: z.string().max(6000).optional(),
  classification: z.enum(['quran', 'hadith_dua', 'general_dua', 'unknown']),
  sourceLabel: z.string().max(200),
  quranRef: quranRefSchema.optional(),
  verification: z.object({
    status: z.enum(['verified_quran', 'verified_high', 'needs_review']),
    confidence: z.number().min(0).max(100),
    summary: z.string().max(2000),
    issues: z.array(z.string().max(500)).max(20),
    screenshotTranslationMatch: z.enum(['matches', 'minor_diff', 'major_diff', 'none_in_image']),
    canonicalSourceUsed: z.boolean(),
    canonicalEdition: z.string().max(100).optional(),
    suggestedArabic: z.string().max(6000).optional(),
    suggestedTranslation: z.string().max(6000).optional(),
    checkedAt: z.string().max(60),
  }),
  tags: z.array(z.string().max(40)).max(12).default([]),
  createdAt: z.string().max(60).optional(),
});

function resolveQuranEdition(language: TranslationLanguage): string {
  // Always use the selected language's verified AlQuran Cloud edition (e.g. tr.diyanet for Turkish).
  // Fall back to QURAN_TRANSLATION_EDITION only if explicitly set for English override.
  if (language === 'en' && config.quranTranslationEdition) {
    return config.quranTranslationEdition;
  }
  return getLanguageOption(language).quranEdition;
}

function buildDuaRecordFromDraft(
  draft: ExtractionDraft,
  verifyReport: RecheckResponse['verification'],
  canonicalApplied: Awaited<ReturnType<typeof lookupCanonicalQuran>>,
  cacheKey: string,
  language: TranslationLanguage,
): DuaRecord {
  const now = new Date().toISOString();
  const useCanonical = Boolean(canonicalApplied && verifyReport.canonicalSourceUsed);

  return {
    id: crypto.randomUUID(),
    imageHash: cacheKey,
    translationLanguage: language,
    title: draft.title,
    occasion: draft.occasion || undefined,
    arabic: useCanonical && canonicalApplied ? canonicalApplied.arabic : draft.arabic,
    transliteration: draft.transliteration,
    translation:
      useCanonical && canonicalApplied ? canonicalApplied.translation : draft.translation,
    existingImageTranslation: draft.existingImageTranslation || undefined,
    classification: useCanonical ? 'quran' : draft.classification,
    sourceLabel:
      useCanonical && canonicalApplied ? canonicalApplied.sourceLabel : draft.sourceLabel,
    quranRef: useCanonical && canonicalApplied ? canonicalApplied.quranRef : draft.quranRef,
    verification: verifyReport,
    tags: [],
    createdAt: now,
    updatedAt: now,
  };
}

function mapErrorStatus(err: unknown): { status: number; message: string } {
  if (err instanceof ImageValidationError) {
    return { status: 400, message: err.message };
  }
  if (err instanceof BudgetExceededError) {
    return { status: 429, message: err.message };
  }
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return {
        status: 413,
        message: `Image is too large. Please keep screenshots under ${config.maxUploadMb} MB.`,
      };
    }
    return { status: 400, message: 'Could not read the uploaded image.' };
  }
  console.error('[api] Error processing dua:', err);
  // Use 503 instead of 502 so Cloudflare's proxy passes our JSON error message through intact.
  return {
    status: 503,
    message:
      'Could not reach the verification service right now. Please try again in a moment.',
  };
}

export function createDuasRouter(deps: {
  store: JsonStore;
  usageGuard: UsageGuard;
  requireAuth: RequestHandler;
  processLimiter: RequestHandler;
  apiLimiter: RequestHandler;
}): Router {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxUploadBytes, files: 1 },
  });

  const geminiCfg = {
    apiKey: config.geminiApiKey,
    model: config.geminiModel,
    verifyModel: config.geminiVerifyModel,
  };

  router.get('/usage', deps.requireAuth, deps.apiLimiter, async (_req, res) => {
    const usage = await deps.usageGuard.getSummary();
    res.json(usage);
  });

  router.post(
    '/process',
    deps.requireAuth,
    deps.processLimiter,
    (req, res, next) => {
      upload.single('image')(req, res, (err: unknown) => {
        if (err) {
          const { status, message } = mapErrorStatus(err);
          res.status(status).json({ error: message });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      if (!req.file?.buffer) {
        res.status(400).json({ error: 'Please select a screenshot to upload.' });
        return;
      }

      let reserved = false;
      try {
        const langParsed = languageSchema.safeParse(req.body?.language);
        const language: TranslationLanguage = langParsed.success
          ? langParsed.data
          : DEFAULT_LANGUAGE;
        const validated = validateImageBuffer(req.file.buffer, config.maxUploadBytes);

        // Zero-token cache lookup by SHA-256 hash + language
        const cacheKey = `img:${validated.sha256}:${language}`;
        const cached = await deps.store.getCacheEntry(cacheKey);
        if (cached) {
          const usage = await deps.usageGuard.getSummary();
          const payload: ProcessResponse = {
            dua: { ...cached.dua, id: crypto.randomUUID() },
            cached: true,
            usage,
          };
          res.json(payload);
          return;
        }

        if (!config.geminiApiKey) {
          res.status(503).json({
            error: 'GEMINI_API_KEY is not set on the server yet. Add it to .env and restart.',
          });
          return;
        }

        await deps.usageGuard.reserve(ESTIMATED_IMAGE_PROCESS_TOKENS);
        reserved = true;

        const draft = await extractDuaFromImage(
          geminiCfg,
          req.file.buffer,
          validated.mimeType,
          language,
        );

        if (!draft.hasDuaText || !draft.arabic) {
          const usage = await deps.usageGuard.reconcile(
            ESTIMATED_IMAGE_PROCESS_TOKENS,
            draft.totalTokens,
          );
          reserved = false;
          res.status(422).json({
            error:
              draft.ocrNotes ||
              'We could not find clear Arabic dua text in that screenshot. Try cropping closer to the dua.',
            usage,
          });
          return;
        }

        const canonicalQuran = draft.quranRef
          ? await lookupCanonicalQuran(draft.quranRef, resolveQuranEdition(language))
          : null;

        const verified = await verifyDuaAndTranslation(
          geminiCfg,
          draft,
          { buffer: req.file.buffer, mimeType: validated.mimeType },
          canonicalQuran,
          language,
        );

        const actualTokens = draft.totalTokens + verified.totalTokens;
        const usage = await deps.usageGuard.reconcile(
          ESTIMATED_IMAGE_PROCESS_TOKENS,
          actualTokens,
        );
        reserved = false;

        const dua = buildDuaRecordFromDraft(
          draft,
          verified.report,
          canonicalQuran,
          validated.sha256,
          language,
        );
        await deps.store.setCacheEntry(cacheKey, dua);

        const payload: ProcessResponse = { dua, cached: false, usage };
        res.json(payload);
      } catch (err) {
        if (reserved) {
          await deps.usageGuard.refund(ESTIMATED_IMAGE_PROCESS_TOKENS);
        }
        const { status, message } = mapErrorStatus(err);
        res.status(status).json({ error: message });
      }
    },
  );

  router.post('/process-text', deps.requireAuth, deps.processLimiter, async (req, res) => {
    const parsed = processTextSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid text input.' });
      return;
    }

    let reserved = false;
    try {
      const language = parsed.data.language;
      const textHash = hashTextKey(parsed.data.text);
      const cacheKey = `txt:${textHash}:${language}`;
      const cached = await deps.store.getCacheEntry(cacheKey);
      if (cached) {
        const usage = await deps.usageGuard.getSummary();
        const payload: ProcessResponse = {
          dua: { ...cached.dua, id: crypto.randomUUID() },
          cached: true,
          usage,
        };
        res.json(payload);
        return;
      }

      if (!config.geminiApiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not set on the server yet. Add it to .env and restart.',
        });
        return;
      }

      await deps.usageGuard.reserve(ESTIMATED_TEXT_PROCESS_TOKENS);
      reserved = true;

      const draft = await extractDuaFromText(geminiCfg, parsed.data.text, language);
      if (!draft.hasDuaText || !draft.arabic) {
        const usage = await deps.usageGuard.reconcile(
          ESTIMATED_TEXT_PROCESS_TOKENS,
          draft.totalTokens,
        );
        reserved = false;
        res.status(422).json({
          error: draft.ocrNotes || 'Could not detect a clear Arabic dua in that text.',
          usage,
        });
        return;
      }

      const canonicalQuran = draft.quranRef
        ? await lookupCanonicalQuran(draft.quranRef, resolveQuranEdition(language))
        : null;

      const verified = await verifyDuaAndTranslation(
        geminiCfg,
        draft,
        undefined,
        canonicalQuran,
        language,
      );
      const usage = await deps.usageGuard.reconcile(
        ESTIMATED_TEXT_PROCESS_TOKENS,
        draft.totalTokens + verified.totalTokens,
      );
      reserved = false;

      const dua = buildDuaRecordFromDraft(
        draft,
        verified.report,
        canonicalQuran,
        textHash,
        language,
      );
      await deps.store.setCacheEntry(cacheKey, dua);

      const payload: ProcessResponse = { dua, cached: false, usage };
      res.json(payload);
    } catch (err) {
      if (reserved) {
        await deps.usageGuard.refund(ESTIMATED_TEXT_PROCESS_TOKENS);
      }
      const { status, message } = mapErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  router.post('/recheck', deps.requireAuth, deps.processLimiter, async (req, res) => {
    const parsed = recheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please fill in both Arabic and English translation first.' });
      return;
    }

    let reserved = false;
    try {
      if (!config.geminiApiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not set on the server yet. Add it to .env and restart.',
        });
        return;
      }

      await deps.usageGuard.reserve(ESTIMATED_RECHECK_TOKENS);
      reserved = true;

      const canonicalQuran = parsed.data.quranRef
        ? await lookupCanonicalQuran(
            parsed.data.quranRef,
            resolveQuranEdition(parsed.data.language),
          )
        : null;

      const verified = await recheckEditedDua(geminiCfg, parsed.data, canonicalQuran);
      const usage = await deps.usageGuard.reconcile(
        ESTIMATED_RECHECK_TOKENS,
        verified.totalTokens,
      );
      reserved = false;

      const payload: RecheckResponse = {
        verification: verified.report,
        canonicalApplied:
          canonicalQuran && verified.report.canonicalSourceUsed
            ? {
                arabic: canonicalQuran.arabic,
                translation: canonicalQuran.translation,
                sourceLabel: canonicalQuran.sourceLabel,
                quranRef: canonicalQuran.quranRef,
              }
            : undefined,
        usage,
      };
      res.json(payload);
    } catch (err) {
      if (reserved) {
        await deps.usageGuard.refund(ESTIMATED_RECHECK_TOKENS);
      }
      const { status, message } = mapErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  router.get('/library', deps.requireAuth, deps.apiLimiter, async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const items = await deps.store.getLibrary();
    if (!q) {
      res.json({ items });
      return;
    }
    const filtered = items.filter((item) => {
      const hay = [
        item.title,
        item.occasion ?? '',
        item.arabic,
        item.transliteration,
        item.translation,
        item.sourceLabel,
        ...item.tags,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    res.json({ items: filtered });
  });

  router.post('/library', deps.requireAuth, deps.apiLimiter, async (req, res) => {
    const parsed = saveLibrarySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dua record. Please review all fields.' });
      return;
    }
    const now = new Date().toISOString();
    const record: DuaRecord = {
      ...parsed.data,
      createdAt: parsed.data.createdAt || now,
      updatedAt: now,
    };
    const saved = await deps.store.upsertLibraryItem(record);
    res.json({ item: saved });
  });

  router.delete('/library/:id', deps.requireAuth, deps.apiLimiter, async (req, res) => {
    const id = req.params.id;
    if (!id || id.length > 100) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    const deleted = await deps.store.deleteLibraryItem(id);
    if (!deleted) {
      res.status(404).json({ error: 'Saved dua not found.' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
