import { useLayoutEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { computeCardTypography } from '../utils/cardTypography';
import {
  getLanguageOption,
  type AccentTheme,
  type DuaRecord,
  type PrintSettings,
} from '../../shared/types';

interface Palette {
  primary: string;
  accent: string;
  softBg: string;
  border: string;
  text: string;
  muted: string;
}

const PALETTES: Record<AccentTheme, Palette> = {
  emerald: {
    primary: '#1F5A4A',
    accent: '#C4A258',
    softBg: '#F4F8F6',
    border: '#1F5A4A',
    text: '#1B2320',
    muted: '#4D5C56',
  },
  navy: {
    primary: '#1E3A5F',
    accent: '#C49A4A',
    softBg: '#F4F6FA',
    border: '#1E3A5F',
    text: '#1A222D',
    muted: '#4B586B',
  },
  plum: {
    primary: '#5C3152',
    accent: '#C8A36A',
    softBg: '#F9F4F7',
    border: '#5C3152',
    text: '#271A24',
    muted: '#614D5C',
  },
  terracotta: {
    primary: '#8A442E',
    accent: '#C79F59',
    softBg: '#FAF5F2',
    border: '#8A442E',
    text: '#2B1F1A',
    muted: '#695249',
  },
  slate: {
    primary: '#334155',
    accent: '#94A3B8',
    softBg: '#F8FAFC',
    border: '#334155',
    text: '#1E293B',
    muted: '#526072',
  },
};

const BW_PALETTE: Palette = {
  primary: '#111111',
  accent: '#555555',
  softBg: '#FFFFFF',
  border: '#1F1F1F',
  text: '#111111',
  muted: '#444444',
};

function CornerOrnament({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <path d="M2 34V10C2 5.58 5.58 2 10 2H34" stroke={color} strokeWidth="2" />
      <path d="M7 28V12C7 9.24 9.24 7 12 7H28" stroke={color} strokeWidth="1" opacity="0.7" />
      <circle cx="10" cy="10" r="2.2" fill={color} />
    </svg>
  );
}

function ArchHeader({ color, accent, compact }: { color: string; accent: string; compact: boolean }) {
  return (
    <svg
      viewBox="0 0 240 44"
      className={compact ? 'w-28 h-5 mx-auto mb-1' : 'w-52 h-9 mx-auto mb-2'}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 38 H64 C84 38 102 10 120 6 C138 10 156 38 176 38 H232"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M120 14 L125 22 L120 30 L115 22 Z" fill={accent} />
      <circle cx="88" cy="31" r="2" fill={accent} />
      <circle cx="152" cy="31" r="2" fill={accent} />
    </svg>
  );
}

function LeafAccent({ color, compact }: { color: string; compact: boolean }) {
  return (
    <svg
      viewBox="0 0 180 24"
      className={compact ? 'w-24 h-4 mx-auto' : 'w-36 h-5 mx-auto'}
      fill="none"
      aria-hidden="true"
    >
      <line x1="6" y1="12" x2="72" y2="12" stroke={color} strokeWidth="1.2" opacity="0.6" />
      <path
        d="M90 4 C96 8 98 12 90 20 C82 12 84 8 90 4 Z"
        stroke={color}
        strokeWidth="1.4"
        fill="none"
      />
      <path d="M80 12 Q74 8 70 12 Q74 16 80 12 Z" fill={color} opacity="0.45" />
      <path d="M100 12 Q106 8 110 12 Q106 16 100 12 Z" fill={color} opacity="0.45" />
      <line x1="108" y1="12" x2="174" y2="12" stroke={color} strokeWidth="1.2" opacity="0.6" />
    </svg>
  );
}

interface PrintCardProps {
  dua: DuaRecord;
  settings: PrintSettings;
}

export function PrintCard({ dua, settings }: PrintCardProps) {
  const palette = settings.colorMode === 'bw' ? BW_PALETTE : PALETTES[settings.accentTheme];
  const langOpt = getLanguageOption(dua.translationLanguage);
  const is4Up = settings.layout === '4-up';
  const is2Up = settings.layout === '2-up';
  const is1Up = settings.layout === '1-up';
  const isCompact = is4Up;

  const fontClass =
    settings.arabicFont === 'Scheherazade New'
      ? 'font-arabic-scheherazade'
      : 'font-arabic-amiri';

  const typo = computeCardTypography({
    arabic: dua.arabic,
    transliteration: dua.transliteration,
    translation: dua.translation,
    layout: settings.layout,
    orientation: settings.orientation,
    showTransliteration: settings.showTransliteration,
    arabicScale: settings.arabicScale,
    textScale: settings.textScale ?? 1,
  });

  // Gentle HEIGHT-ONLY overflow guard (never checks scrollWidth so Arabic overhang can never shrink text!).
  // Clamped safely to >= 0.72 so text can never collapse tiny.
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [heightGuard, setHeightGuard] = useState(1);

  const guardKey = [
    dua.arabic,
    dua.transliteration,
    dua.translation,
    settings.layout,
    settings.orientation,
    settings.arabicFont,
    settings.arabicScale,
    settings.textScale ?? 1,
    settings.showTransliteration,
    settings.showTitle,
    settings.showSource,
    settings.showStudentNameLine,
    settings.showQrCode,
    settings.template,
    settings.schoolFooter,
  ].join('|');

  useLayoutEffect(() => {
    const check = () => {
      const box = boxRef.current;
      const inner = innerRef.current;
      if (!box || !inner || box.clientHeight <= 0) {
        setHeightGuard(1);
        return;
      }
      const ratio = box.clientHeight / Math.max(1, inner.offsetHeight);
      if (ratio >= 0.99) {
        setHeightGuard(1);
      } else {
        setHeightGuard(Math.max(0.72, Math.floor(ratio * 0.96 * 100) / 100));
      }
    };

    setHeightGuard(1);
    const raf = requestAnimationFrame(check);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(check).catch(() => undefined);
    }
    return () => cancelAnimationFrame(raf);
  }, [guardKey]);

  const arabicPt = Math.round(typo.arabicPt * heightGuard * 10) / 10;
  const translitPt = Math.round(typo.translitPt * heightGuard * 10) / 10;
  const englishPt = Math.round(typo.englishPt * heightGuard * 10) / 10;

  const qrUrl = dua.quranRef
    ? `https://quran.com/${dua.quranRef.surah}/${dua.quranRef.startAyah}`
    : null;
  const showQr = Boolean(settings.showQrCode && qrUrl);

  const outerStyle: React.CSSProperties =
    settings.template === 'gold-frame'
      ? {
          background: palette.softBg,
          border: `3px double ${palette.primary}`,
          outline: `1.5px solid ${palette.accent}`,
          outlineOffset: is4Up ? '-6px' : '-9px',
        }
      : settings.template === 'archway'
        ? {
            background: '#FFFFFF',
            border: `2px solid ${palette.border}`,
          }
        : settings.template === 'botanical'
          ? {
              background: palette.softBg,
              border: `1.5px solid ${palette.accent}`,
            }
          : {
              background: '#FFFFFF',
              border: `1px solid ${settings.colorMode === 'bw' ? '#333333' : '#D4D4D4'}`,
            };

  return (
    <article
      style={outerStyle}
      className={`relative w-full h-full flex flex-col justify-between box-border overflow-hidden ${
        is4Up ? 'p-3 rounded-lg' : is2Up ? 'p-5 rounded-xl' : is1Up ? 'p-8 rounded-2xl' : ''
      }`}
    >
      {/* Template corner ornaments */}
      {(settings.template === 'archway' || settings.template === 'gold-frame') && (
        <>
          <CornerOrnament
            color={palette.accent}
            className={`absolute top-1.5 left-1.5 ${is4Up ? 'w-5 h-5' : 'w-8 h-8'}`}
          />
          <CornerOrnament
            color={palette.accent}
            className={`absolute top-1.5 right-1.5 rotate-90 ${is4Up ? 'w-5 h-5' : 'w-8 h-8'}`}
          />
          <CornerOrnament
            color={palette.accent}
            className={`absolute bottom-1.5 right-1.5 rotate-180 ${is4Up ? 'w-5 h-5' : 'w-8 h-8'}`}
          />
          <CornerOrnament
            color={palette.accent}
            className={`absolute bottom-1.5 left-1.5 -rotate-90 ${is4Up ? 'w-5 h-5' : 'w-8 h-8'}`}
          />
        </>
      )}

      {/* Top Section */}
      <div className="relative z-10 text-center shrink-0">
        {settings.showStudentNameLine && !is4Up && (
          <div
            style={{ color: palette.muted, fontSize: `${typo.metaPt}pt` }}
            className="flex justify-between items-center mb-3 px-1 font-medium"
          >
            <span>Name: _______________________</span>
            <span>Date: ______________</span>
          </div>
        )}

        {settings.template === 'archway' && (
          <ArchHeader color={palette.primary} accent={palette.accent} compact={isCompact} />
        )}

        {settings.showTitle && dua.title && (
          <h3
            style={{ color: palette.primary, fontSize: `${typo.titlePt}pt` }}
            className="font-bold uppercase tracking-[0.12em] leading-snug"
          >
            {dua.title}
          </h3>
        )}

        {settings.template === 'minimal' && (
          <div
            style={{ backgroundColor: palette.accent }}
            className={`mx-auto mt-1.5 ${is4Up ? 'w-12 h-0.5' : 'w-20 h-0.5'}`}
          />
        )}

        {settings.template === 'botanical' && (
          <div className="mt-1">
            <LeafAccent color={palette.primary} compact={isCompact} />
          </div>
        )}
      </div>

      {/* Main Content */}
      <div
        ref={boxRef}
        className="relative z-10 flex-1 min-h-0 w-full flex items-center justify-center my-2"
      >
        <div
          ref={innerRef}
          className={`w-full flex flex-col items-center justify-center text-center ${
            is4Up ? 'gap-1.5 px-1' : is2Up ? 'gap-2.5 px-2' : 'gap-4 px-3'
          }`}
        >
          <p
            dir="rtl"
            className={`${fontClass} w-full break-words`}
            style={{
              fontSize: `${arabicPt}pt`,
              lineHeight: typo.arabicLineHeight,
              color: palette.text,
            }}
          >
            {dua.arabic}
          </p>

          {settings.showTransliteration && dua.transliteration && (
            <p
              style={{
                fontSize: `${translitPt}pt`,
                color: palette.muted,
              }}
              className="italic leading-relaxed max-w-[94%]"
            >
              {dua.transliteration}
            </p>
          )}

          {settings.template !== 'minimal' && (
            <div
              style={{ backgroundColor: palette.accent }}
              className={`opacity-65 shrink-0 ${is4Up ? 'w-10 h-px' : 'w-16 h-px'}`}
            />
          )}

          <p
            dir={langOpt.rtl ? 'rtl' : 'ltr'}
            style={{
              fontSize: `${englishPt}pt`,
              color: palette.text,
            }}
            className="font-medium leading-relaxed max-w-[94%]"
          >
            &ldquo;{dua.translation}&rdquo;
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10 flex items-end justify-between gap-2 shrink-0 pt-1">
        <div className="flex-1 text-left" style={{ fontSize: `${typo.metaPt}pt`, color: palette.muted }}>
          {settings.schoolFooter.trim() && (
            <span className="font-medium opacity-85">{settings.schoolFooter.trim()}</span>
          )}
        </div>

        {settings.showSource && dua.sourceLabel && (
          <div
            style={{ fontSize: `${typo.metaPt}pt`, color: palette.primary }}
            className="font-semibold text-center whitespace-nowrap"
          >
            {dua.sourceLabel}
          </div>
        )}

        <div className="flex-1 flex justify-end items-end gap-1.5">
          {showQr && qrUrl && (
            <div className="flex flex-col items-center">
              <div className="bg-white p-0.5 rounded border border-neutral-200">
                <QRCodeSVG
                  value={qrUrl}
                  size={is4Up ? 30 : is2Up ? 42 : 54}
                  fgColor={palette.primary}
                  bgColor="#FFFFFF"
                />
              </div>
              {!is4Up && (
                <span
                  style={{ color: palette.muted }}
                  className="text-[8px] font-medium mt-0.5 leading-none"
                >
                  Scan to listen
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
