import { useState } from 'react';
import {
  ArrowRight,
  Check,
  RefreshCw,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { VerificationBadge } from './VerificationBadge';
import {
  getLanguageOption,
  type DuaRecord,
  type UsageSummary,
} from '../../shared/types';

interface ReviewEditorProps {
  dua: DuaRecord;
  cached: boolean;
  previewUrl?: string;
  onChange: (next: DuaRecord) => void;
  onUsageUpdate: (usage: UsageSummary) => void;
  onContinue: () => void;
  onStartOver: () => void;
}

export function ReviewEditor({
  dua,
  cached,
  previewUrl,
  onChange,
  onUsageUpdate,
  onContinue,
  onStartOver,
}: ReviewEditorProps) {
  const [zoomed, setZoomed] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [recheckError, setRecheckError] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState(dua.tags.join(', '));

  const langOpt = getLanguageOption(dua.translationLanguage);

  const hasSuggestedArabic =
    dua.verification.suggestedArabic &&
    dua.verification.suggestedArabic.trim() !== dua.arabic.trim();
  const hasSuggestedTranslation =
    dua.verification.suggestedTranslation &&
    dua.verification.suggestedTranslation.trim() !== dua.translation.trim();

  async function handleRecheck() {
    if (!dua.arabic.trim() || !dua.translation.trim()) {
      setRecheckError('Please keep both Arabic and English translation filled in before re-checking.');
      return;
    }
    setRechecking(true);
    setRecheckError(null);
    try {
      const res = await api.recheckDua({
        arabic: dua.arabic,
        translation: dua.translation,
        transliteration: dua.transliteration,
        sourceLabel: dua.sourceLabel,
        existingImageTranslation: dua.existingImageTranslation,
        quranRef: dua.quranRef,
        language: dua.translationLanguage || 'tr',
      });
      onUsageUpdate(res.usage);
      onChange({
        ...dua,
        arabic: res.canonicalApplied ? res.canonicalApplied.arabic : dua.arabic,
        translation: res.canonicalApplied ? res.canonicalApplied.translation : dua.translation,
        sourceLabel: res.canonicalApplied ? res.canonicalApplied.sourceLabel : dua.sourceLabel,
        quranRef: res.canonicalApplied ? res.canonicalApplied.quranRef : dua.quranRef,
        verification: res.verification,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setRecheckError(err instanceof ApiError ? err.message : 'Could not re-check right now.');
    } finally {
      setRechecking(false);
    }
  }

  function applySuggestions() {
    onChange({
      ...dua,
      arabic: hasSuggestedArabic ? dua.verification.suggestedArabic! : dua.arabic,
      translation: hasSuggestedTranslation
        ? dua.verification.suggestedTranslation!
        : dua.translation,
      updatedAt: new Date().toISOString(),
    });
  }

  function handleTagsChange(value: string) {
    setTagDraft(value);
    const parsed = value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);
    onChange({ ...dua, tags: parsed });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1E2421]">Review &amp; Double-Check</h2>
          <p className="text-sm text-[#5A655F]">
            Quickly check the Arabic and translation below—you can edit any word before printing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cached && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              <Check className="w-3.5 h-3.5" />
              Loaded from cache (0 tokens used)
            </span>
          )}
          <button
            type="button"
            onClick={onStartOver}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DED5C5] hover:bg-[#F5F0E6] text-sm font-medium text-[#49544E] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            New Dua
          </button>
        </div>
      </div>

      <VerificationBadge report={dua.verification} />

      {(hasSuggestedArabic || hasSuggestedTranslation) && (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-sm text-sky-950">
            <p className="font-semibold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-sky-700" />
              Proofreader suggested a small refinement:
            </p>
            {hasSuggestedArabic && (
              <p className="text-base font-arabic-amiri" dir="rtl">
                {dua.verification.suggestedArabic}
              </p>
            )}
            {hasSuggestedTranslation && (
              <p className="text-xs sm:text-sm italic opacity-90">
                &ldquo;{dua.verification.suggestedTranslation}&rdquo;
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={applySuggestions}
            className="shrink-0 px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold cursor-pointer"
          >
            Apply Suggestion
          </button>
        </div>
      )}

      <div className={`grid gap-6 ${previewUrl ? 'lg:grid-cols-12' : 'lg:grid-cols-1'}`}>
        {previewUrl && (
          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#2A332E]">Original Screenshot</span>
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F5A4A] hover:underline cursor-pointer"
              >
                {zoomed ? (
                  <>
                    <ZoomOut className="w-3.5 h-3.5" /> Fit view
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-3.5 h-3.5" /> Zoom in
                  </>
                )}
              </button>
            </div>
            <div
              className={`bg-white rounded-2xl border border-[#E7DFD1] p-3 shadow-sm overflow-auto ${
                zoomed ? 'max-h-[600px]' : ''
              }`}
            >
              <img
                src={previewUrl}
                alt="Uploaded dua screenshot"
                className={`mx-auto rounded-xl transition-transform ${
                  zoomed ? 'max-w-none w-[160%]' : 'max-h-[500px] w-auto object-contain'
                }`}
              />
            </div>
          </div>
        )}

        <div className={`${previewUrl ? 'lg:col-span-7' : ''} bg-white rounded-2xl border border-[#E7DFD1] p-5 sm:p-6 shadow-sm space-y-5`}>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#6B7670] mb-1.5">
                Title
              </label>
              <input
                type="text"
                value={dua.title}
                onChange={(e) => onChange({ ...dua, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#6B7670] mb-1.5">
                Source / Reference
              </label>
              <input
                type="text"
                value={dua.sourceLabel}
                onChange={(e) => onChange({ ...dua, sourceLabel: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#6B7670] mb-1.5">
              Arabic Text (with Harakat / Tashkeel)
            </label>
            <textarea
              dir="rtl"
              rows={3}
              value={dua.arabic}
              onChange={(e) => onChange({ ...dua, arabic: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] font-arabic-scheherazade text-2xl sm:text-3xl leading-[2.1] text-right focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#6B7670] mb-1.5">
              Transliteration
            </label>
            <input
              type="text"
              value={dua.transliteration}
              onChange={(e) => onChange({ ...dua, transliteration: e.target.value })}
              placeholder="Optional phonetic pronunciation"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] text-sm italic focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#6B7670] mb-1.5">
              {langOpt.nativeName} Translation
            </label>
            <textarea
              dir={langOpt.rtl ? 'rtl' : 'ltr'}
              rows={3}
              value={dua.translation}
              onChange={(e) => onChange({ ...dua, translation: e.target.value })}
              className={`w-full px-3.5 py-2.5 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] text-base sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A] ${
                langOpt.rtl ? 'text-right' : ''
              }`}
            />
          </div>

          {dua.existingImageTranslation && (
            <div className="rounded-xl bg-[#F5F1E9] border border-[#E2D9C8] p-3.5 text-xs sm:text-sm text-[#49544E]">
              <span className="font-semibold text-[#2A332E]">
                Translation shown in original screenshot:{' '}
              </span>
              &ldquo;{dua.existingImageTranslation}&rdquo;
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#6B7670] mb-1.5">
              Tags for Saved Library (comma-separated)
            </label>
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => handleTagsChange(e.target.value)}
              placeholder="Morning, Grade 2, Ramadan"
              className="w-full px-3.5 py-2 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
            />
          </div>

          {recheckError && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900">
              {recheckError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE9DD]">
            <button
              type="button"
              disabled={rechecking}
              onClick={() => void handleRecheck()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#1F5A4A]/30 text-[#1F5A4A] hover:bg-[#1F5A4A]/5 disabled:opacity-60 text-sm font-semibold transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${rechecking ? 'animate-spin' : ''}`} />
              {rechecking ? 'Re-checking…' : 'Re-check my edits'}
            </button>

            <button
              type="button"
              onClick={onContinue}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1F5A4A] hover:bg-[#17463A] text-white font-semibold text-sm sm:text-base shadow-sm transition cursor-pointer"
            >
              Looks Good — Design &amp; Print
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
