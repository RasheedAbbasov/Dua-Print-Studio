import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  Printer,
  Share2,
} from 'lucide-react';
import { PrintCard } from './PrintCard';
import type {
  AccentTheme,
  ArabicFontChoice,
  DuaRecord,
  PrintSettings,
  PrintTemplate,
  SheetLayout,
  WorksheetMode,
} from '../../shared/types';

const PREFS_KEY = 'dua_print_studio_prefs_v1';

const DEFAULT_SETTINGS: PrintSettings = {
  template: 'archway',
  colorMode: 'color',
  accentTheme: 'emerald',
  layout: '1-up',
  orientation: 'portrait',
  arabicFont: 'Amiri',
  arabicScale: 1,
  showTransliteration: true,
  showSource: true,
  showTitle: true,
  showStudentNameLine: false,
  showQrCode: true,
  worksheetMode: 'none',
  schoolFooter: '',
};

function loadInitialSettings(): PrintSettings {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<PrintSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const TEMPLATES: Array<{ id: PrintTemplate; label: string }> = [
  { id: 'archway', label: 'Archway' },
  { id: 'gold-frame', label: 'Classic Frame' },
  { id: 'botanical', label: 'Botanical' },
  { id: 'minimal', label: 'Minimal' },
];

const THEMES: Array<{ id: AccentTheme; label: string; swatch: string }> = [
  { id: 'emerald', label: 'Emerald', swatch: '#1F5A4A' },
  { id: 'navy', label: 'Navy', swatch: '#1E3A5F' },
  { id: 'plum', label: 'Plum', swatch: '#5C3152' },
  { id: 'terracotta', label: 'Terracotta', swatch: '#8A442E' },
  { id: 'slate', label: 'Slate', swatch: '#334155' },
];

interface PrintDesignerProps {
  dua: DuaRecord;
  isSaved: boolean;
  onSave: () => Promise<void>;
  onBack: () => void;
}

export function PrintDesigner({ dua, isSaved, onSave, onBack }: PrintDesignerProps) {
  const [settings, setSettings] = useState<PrintSettings>(loadInitialSettings);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [previewScale, setPreviewScale] = useState(0.55);

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const singleCardRef = useRef<HTMLDivElement>(null);

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  // Compute responsive screen preview scale for 8.5" x 11" sheet (96 CSS px per inch)
  useEffect(() => {
    const updateScale = () => {
      if (!stageRef.current) return;
      const availableW = Math.max(260, stageRef.current.clientWidth - 32);
      const sheetPxW = (settings.orientation === 'portrait' ? 8.5 : 11) * 96;
      const fit = Math.min(0.72, availableW / sheetPxW);
      setPreviewScale(Math.max(0.3, fit));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [settings.orientation]);

  function update<K extends keyof PrintSettings>(key: K, value: PrintSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function renderPngDataUrl(): Promise<string> {
    const target = settings.layout === '1-up' ? sheetRef.current : singleCardRef.current;
    if (!target) throw new Error('Preview is not ready.');
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    return toPng(target, {
      pixelRatio: 3,
      cacheBust: true,
      backgroundColor: '#FFFFFF',
    });
  }

  async function handleDownloadPng() {
    setExporting(true);
    setFeedback(null);
    try {
      const dataUrl = await renderPngDataUrl();
      const safeName =
        dua.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || 'dua';
      const link = document.createElement('a');
      link.download = `${safeName}.png`;
      link.href = dataUrl;
      link.click();
      setFeedback('High-resolution PNG downloaded!');
    } catch {
      setFeedback('Could not generate PNG in this browser. Try Print → Save as PDF instead.');
    } finally {
      setExporting(false);
    }
  }

  async function handleSharePng() {
    setExporting(true);
    setFeedback(null);
    try {
      const dataUrl = await renderPngDataUrl();
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], 'dua-card.png', { type: 'image/png' });
      if (canShareFiles && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: dua.title,
          text: dua.translation,
          files: [file],
        });
      } else {
        await handleDownloadPng();
      }
    } catch (err) {
      if ((err as DOMException).name !== 'AbortError') {
        setFeedback('Could not open share sheet. Downloaded PNG option works anytime.');
      }
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyText() {
    const lines = [
      dua.title ? `*${dua.title}*` : '',
      dua.arabic,
      settings.showTransliteration && dua.transliteration ? dua.transliteration : '',
      `"${dua.translation}"`,
      settings.showSource && dua.sourceLabel ? `— ${dua.sourceLabel}` : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback('Clipboard access was blocked by the browser.');
    }
  }

  async function handleSaveClick() {
    setSaving(true);
    setFeedback(null);
    try {
      await onSave();
      setFeedback('Saved to Library! You can reprint anytime with 0 tokens.');
    } catch {
      setFeedback('Could not save to library. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const sheetCount = settings.layout === '1-up' ? 1 : settings.layout === '2-up' ? 2 : 4;
  const sheetW = (settings.orientation === 'portrait' ? 8.5 : 11) * 96;
  const sheetH = (settings.orientation === 'portrait' ? 11 : 8.5) * 96;

  return (
    <div className="space-y-5">
      {/* Dynamic @page orientation for crisp 8.5x11 printing */}
      <style>{`@media print { @page { size: letter ${settings.orientation}; margin: 0; } }`}</style>

      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#DED5C5] hover:bg-[#F5F0E6] text-sm font-medium text-[#49544E] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Edit
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveClick()}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition cursor-pointer ${
              isSaved
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-white border-[#DED5C5] hover:bg-[#F5F0E6] text-[#1E2421]'
            }`}
          >
            {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            {saving ? 'Saving…' : isSaved ? 'Saved' : 'Save to Library'}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#DED5C5] hover:bg-[#F5F0E6] text-sm font-semibold text-[#1E2421] cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy Text'}
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#DED5C5] hover:bg-[#F5F0E6] text-sm font-semibold text-[#1E2421] disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Creating…' : 'PNG Image'}
          </button>

          {canShareFiles && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleSharePng()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#DED5C5] hover:bg-[#F5F0E6] text-sm font-semibold text-[#1E2421] cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F5A4A] hover:bg-[#17463A] text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print 8.5&quot; × 11&quot;
          </button>
        </div>
      </div>

      {feedback && (
        <div className="no-print rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid xl:grid-cols-12 gap-6 items-start">
        {/* Controls Sidebar */}
        <div className="no-print xl:col-span-4 bg-white rounded-2xl border border-[#E7DFD1] p-5 shadow-sm space-y-5">
          {/* Template */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7670] mb-2">
              Design Style
            </label>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => update('template', t.id)}
                  className={`px-3 py-2 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                    settings.template === t.id
                      ? 'bg-[#1F5A4A] text-white border-[#1F5A4A]'
                      : 'bg-[#FCFBF8] text-[#2A332E] border-[#DED5C5] hover:border-[#1F5A4A]/50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color Mode + Accent Swatches */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7670]">
              Color Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update('colorMode', 'color')}
                className={`px-3 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
                  settings.colorMode === 'color'
                    ? 'bg-[#1F5A4A] text-white border-[#1F5A4A]'
                    : 'bg-[#FCFBF8] text-[#2A332E] border-[#DED5C5]'
                }`}
              >
                Full Color
              </button>
              <button
                type="button"
                onClick={() => update('colorMode', 'bw')}
                className={`px-3 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
                  settings.colorMode === 'bw'
                    ? 'bg-[#1E2421] text-white border-[#1E2421]'
                    : 'bg-[#FCFBF8] text-[#2A332E] border-[#DED5C5]'
                }`}
              >
                Ink-Saver B&amp;W
              </button>
            </div>

            {settings.colorMode === 'color' && (
              <div className="flex items-center gap-2 pt-1">
                {THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    title={th.label}
                    aria-label={`Accent color ${th.label}`}
                    onClick={() => update('accentTheme', th.id)}
                    style={{ backgroundColor: th.swatch }}
                    className={`w-8 h-8 rounded-full transition cursor-pointer ${
                      settings.accentTheme === th.id
                        ? 'ring-2 ring-offset-2 ring-[#1E2421] scale-105'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Paper Layout & Orientation */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7670]">
              8.5&quot; × 11&quot; Sheet Layout
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: '1-up', label: '1 Poster' },
                  { id: '2-up', label: '2 Half' },
                  { id: '4-up', label: '4 Cards' },
                ] as Array<{ id: SheetLayout; label: string }>
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => update('layout', l.id)}
                  className={`px-2 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer ${
                    settings.layout === l.id
                      ? 'bg-[#1F5A4A] text-white border-[#1F5A4A]'
                      : 'bg-[#FCFBF8] text-[#2A332E] border-[#DED5C5]'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['portrait', 'landscape'] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => update('orientation', o)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold capitalize cursor-pointer ${
                    settings.orientation === o
                      ? 'bg-[#EFE9DD] text-[#1E2421] border-[#C8BBA4]'
                      : 'bg-white text-[#6B7670] border-[#E7DFD1]'
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>

          {/* Font & Size */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-[#6B7670]">
                Arabic Font &amp; Size
              </label>
              <span className="text-xs font-semibold text-[#1F5A4A]">
                {Math.round(settings.arabicScale * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['Amiri', 'Scheherazade New'] as ArabicFontChoice[]).map((font) => (
                <button
                  key={font}
                  type="button"
                  onClick={() => update('arabicFont', font)}
                  className={`px-2 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    settings.arabicFont === font
                      ? 'bg-[#EFE9DD] text-[#1E2421] border-[#C8BBA4]'
                      : 'bg-white text-[#6B7670] border-[#E7DFD1]'
                  }`}
                >
                  {font === 'Amiri' ? 'Amiri (Classic)' : 'Scheherazade'}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={settings.arabicScale}
              onChange={(e) => update('arabicScale', Number(e.target.value))}
              className="w-full accent-[#1F5A4A]"
            />
          </div>

          {/* Kids Worksheet Mode (when 1-up portrait) */}
          {settings.layout === '1-up' && settings.orientation === 'portrait' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7670] mb-2">
                Kids Worksheet Area
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'none', label: 'None' },
                    { id: 'draw', label: 'Draw Box' },
                    { id: 'practice', label: 'Lines' },
                  ] as Array<{ id: WorksheetMode; label: string }>
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => update('worksheetMode', w.id)}
                    className={`px-2 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      settings.worksheetMode === w.id
                        ? 'bg-[#EFE9DD] text-[#1E2421] border-[#C8BBA4]'
                        : 'bg-white text-[#6B7670] border-[#E7DFD1]'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Checkboxes */}
          <div className="space-y-2 text-sm text-[#2A332E]">
            {(
              [
                ['showTitle', 'Show title'],
                ['showTransliteration', 'Show transliteration'],
                ['showSource', 'Show source citation'],
                ['showStudentNameLine', 'Add "Name / Date" header line'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) => update(key, e.target.checked)}
                  className="w-4 h-4 rounded border-[#C8BFB0] text-[#1F5A4A] focus:ring-[#1F5A4A]"
                />
                {label}
              </label>
            ))}

            {dua.quranRef && (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settings.showQrCode}
                  onChange={(e) => update('showQrCode', e.target.checked)}
                  className="w-4 h-4 rounded border-[#C8BFB0] text-[#1F5A4A] focus:ring-[#1F5A4A]"
                />
                Show Quran.com audio QR code
              </label>
            )}
          </div>

          {/* Optional School Footer */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7670] mb-1.5">
              School / Class Footer (optional)
            </label>
            <input
              type="text"
              value={settings.schoolFooter}
              onChange={(e) => update('schoolFooter', e.target.value)}
              placeholder="e.g. Grade 2 Islamic Studies"
              className="w-full px-3 py-2 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
            />
          </div>

          <p className="text-xs text-[#7D8781] leading-relaxed">
            <strong>Print tip:</strong> Select paper size <strong>Letter (8.5&quot; × 11&quot;)</strong>{' '}
            and set Margins to <strong>None</strong>. Enable <em>Background graphics</em> if using
            full color.
          </p>
        </div>

        {/* Live 8.5" x 11" Print Sheet Preview */}
        <div
          ref={stageRef}
          className="print-preview-stage xl:col-span-8 bg-[#EAE4D8] rounded-3xl border border-[#DED5C5] p-4 flex flex-col items-center justify-center overflow-hidden min-h-[420px]"
        >
          <div
            className="print-scale-wrapper shadow-2xl rounded-sm"
            style={{
              width: `${sheetW * previewScale}px`,
              height: `${sheetH * previewScale}px`,
            }}
          >
            <div
              ref={sheetRef}
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
              }}
              className={`print-sheet ${settings.orientation} layout-${settings.layout}`}
            >
              {Array.from({ length: sheetCount }).map((_, idx) => (
                <div
                  key={idx}
                  ref={idx === 0 ? singleCardRef : undefined}
                  className={sheetCount === 1 ? 'w-full h-full flex' : 'cut-cell'}
                >
                  <PrintCard dua={dua} settings={settings} />
                </div>
              ))}
            </div>
          </div>
          <p className="no-print text-xs text-[#6B6254] mt-3 font-medium">
            US Letter Preview • {settings.orientation === 'portrait' ? '8.5" × 11"' : '11" × 8.5"'} •{' '}
            {sheetCount === 1
              ? 'Full-page poster'
              : `${sheetCount} copies per sheet with dashed cut lines`}
          </p>
        </div>
      </div>
    </div>
  );
}
