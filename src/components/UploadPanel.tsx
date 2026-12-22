import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import {
  FileText,
  Globe,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { compressImageForUpload } from '../utils/imageCompress';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  type DuaRecord,
  type TranslationLanguage,
  type UsageSummary,
} from '../../shared/types';

const LANG_PREF_KEY = 'dua_print_studio_lang_v1';

function loadSavedLanguage(): TranslationLanguage {
  try {
    const saved = localStorage.getItem(LANG_PREF_KEY);
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
      return saved as TranslationLanguage;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LANGUAGE;
}

interface UploadPanelProps {
  usage: UsageSummary | null;
  onProcessed: (result: {
    dua: DuaRecord;
    cached: boolean;
    usage: UsageSummary;
    previewUrl?: string;
  }) => void;
  onUsageUpdate: (usage: UsageSummary) => void;
}

const STEPS = [
  'Reading Arabic text & diacritics…',
  'Checking Quran & double-checking translation…',
  'Preparing your printable sheet…',
];

export function UploadPanel({ usage, onProcessed, onUsageUpdate }: UploadPanelProps) {
  const [mode, setMode] = useState<'image' | 'text'>('image');
  const [language, setLanguage] = useState<TranslationLanguage>(loadSavedLanguage);
  const [dragging, setDragging] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [processing, setProcessing] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_PREF_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  useEffect(() => {
    if (!processing) {
      setStepIdx(0);
      return;
    }
    const t1 = setTimeout(() => setStepIdx(1), 2200);
    const t2 = setTimeout(() => setStepIdx(2), 5500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [processing]);

  const handleImageFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        setError('Please select a JPEG, PNG, or WebP screenshot image.');
        return;
      }
      setError(null);
      setProcessing(true);

      let previewUrl: string | undefined;
      try {
        const compressed = await compressImageForUpload(file);
        previewUrl = compressed.previewUrl;
        const result = await api.processScreenshot(compressed.blob, compressed.fileName, language);
        onUsageUpdate(result.usage);
        onProcessed({ ...result, previewUrl });
      } catch (err) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        if (err instanceof ApiError && err.usage) {
          onUsageUpdate(err.usage);
        }
        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not process that screenshot. Please try again.',
        );
      } finally {
        setProcessing(false);
      }
    },
    [language, onProcessed, onUsageUpdate],
  );

  // Support Ctrl+V / Cmd+V screenshot paste anywhere on the upload screen
  useEffect(() => {
    if (mode !== 'image' || processing) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleImageFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [mode, processing, handleImageFile]);

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleImageFile(file);
  }

  async function handleTextSubmit() {
    if (pastedText.trim().length < 3) {
      setError('Please paste the Arabic dua text first.');
      return;
    }
    setError(null);
    setProcessing(true);
    try {
      const result = await api.processText(pastedText, language);
      onUsageUpdate(result.usage);
      onProcessed({ ...result });
    } catch (err) {
      if (err instanceof ApiError && err.usage) {
        onUsageUpdate(err.usage);
      }
      setError(
        err instanceof ApiError ? err.message : 'Could not analyze that text. Please try again.',
      );
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#1E2421] tracking-tight">
          Add a Dua to Beautify &amp; Verify
        </h2>
        <p className="text-sm sm:text-base text-[#5A655F]">
          Upload an Instagram screenshot (with or without translation), and we&apos;ll double-check
          it before formatting it for 8.5&quot; × 11&quot; printing.
        </p>
      </div>

      {/* Mode Switch + Translation Language Picker */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <div className="inline-flex bg-[#EFE9DD] p-1 rounded-xl border border-[#E2D9C8]">
          <button
            type="button"
            disabled={processing}
            onClick={() => {
              setMode('image');
              setError(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              mode === 'image'
                ? 'bg-white text-[#1F5A4A] shadow-sm'
                : 'text-[#5A655F] hover:text-[#1E2421]'
            }`}
          >
            <ImagePlus className="w-4 h-4" />
            Upload Screenshot
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => {
              setMode('text');
              setError(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              mode === 'text'
                ? 'bg-white text-[#1F5A4A] shadow-sm'
                : 'text-[#5A655F] hover:text-[#1E2421]'
            }`}
          >
            <FileText className="w-4 h-4" />
            Paste Text Instead
          </button>
        </div>

        <label className="inline-flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-[#D7CEBE] shadow-sm text-sm text-[#2A332E]">
          <Globe className="w-4 h-4 text-[#1F5A4A] shrink-0" />
          <span className="font-semibold text-xs text-[#6B7670] uppercase tracking-wide">
            Language
          </span>
          <select
            aria-label="Translation language"
            disabled={processing}
            value={language}
            onChange={(e) => setLanguage(e.target.value as TranslationLanguage)}
            className="bg-transparent font-semibold text-[#1E2421] focus:outline-none cursor-pointer pr-1"
          >
            {SUPPORTED_LANGUAGES.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {processing ? (
        <div className="bg-white rounded-3xl border border-[#E7DFD1] shadow-sm p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#1F5A4A]/10 text-[#1F5A4A] flex items-center justify-center">
            <Sparkles className="w-8 h-8 animate-pulse" />
          </div>
          <div>
            <p className="text-lg font-bold text-[#1E2421]">{STEPS[stepIdx]}</p>
            <p className="text-sm text-[#6B7670] mt-1">
              This usually takes 5–12 seconds because we run a second accuracy check.
            </p>
          </div>
          <div className="flex justify-center gap-2 pt-1">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-2 rounded-full transition-all duration-500 ${
                  i <= stepIdx ? 'w-10 bg-[#1F5A4A]' : 'w-4 bg-[#E2D9C8]'
                }`}
              />
            ))}
          </div>
        </div>
      ) : mode === 'image' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`bg-white rounded-3xl border-2 border-dashed p-10 sm:p-14 text-center transition cursor-pointer shadow-sm ${
            dragging
              ? 'border-[#1F5A4A] bg-[#1F5A4A]/5 scale-[1.01]'
              : 'border-[#CFC4B0] hover:border-[#1F5A4A]/60 hover:bg-[#FCFBF8]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImageFile(file);
              e.target.value = '';
            }}
          />
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#1F5A4A] text-white flex items-center justify-center shadow-md mb-5">
            <Upload className="w-8 h-8" strokeWidth={1.75} />
          </div>
          <p className="text-lg font-bold text-[#1E2421]">
            Tap to choose a screenshot from your phone or computer
          </p>
          <p className="text-sm text-[#6B7670] mt-2">
            Or drag &amp; drop here, or press <kbd className="px-1.5 py-0.5 rounded bg-[#EFE9DD] text-xs font-semibold">Ctrl+V</kbd> to paste.
          </p>
          <p className="text-xs text-[#8A948E] mt-4">
            Supports JPG, PNG, WebP • Automatically resized in your browser to save tokens
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#E7DFD1] shadow-sm p-6 sm:p-8 space-y-4">
          <label htmlFor="paste-dua" className="block text-sm font-semibold text-[#2A332E]">
            Paste Arabic dua or verse (optional: include an English translation too)
          </label>
          <textarea
            id="paste-dua"
            rows={5}
            dir="auto"
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="رَبِّ زِدْنِي عِلْمًا"
            className="w-full rounded-2xl border border-[#D7CEBE] bg-[#FCFBF8] p-4 text-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
          />
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <span className="text-xs text-[#7D8781]">
              Text mode skips OCR and uses fewer API tokens.
            </span>
            <button
              type="button"
              onClick={() => void handleTextSubmit()}
              className="px-6 py-3 rounded-xl bg-[#1F5A4A] hover:bg-[#17463A] text-white font-semibold text-sm sm:text-base shadow-sm transition cursor-pointer"
            >
              Verify &amp; Format
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-4 text-sm text-amber-950"
        >
          {error}
        </div>
      )}

      {/* Trust & Quota Footer */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#5A655F]">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E7DFD1]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#1F5A4A]" />
          Quran verses verified against canonical Uthmani text
        </span>
        {usage && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E7DFD1]">
            Daily uses left:{' '}
            <strong className="text-[#1F5A4A]">
              {usage.remainingRequests} / {usage.requestsCap}
            </strong>
          </span>
        )}
      </div>
    </div>
  );
}
