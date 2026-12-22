import type { SheetLayout, SheetOrientation } from '../../shared/types';

// Arabic combining marks (tashkeel/harakat, tatweel, Quranic pause marks)
// that add to UTF-16 .length without adding visible letter width.
const ARABIC_DIACRITICS_RE = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g;

export function countVisibleArabicChars(text: string): number {
  return text.replace(ARABIC_DIACRITICS_RE, '').replace(/\s+/g, ' ').trim().length;
}

export interface CardTypography {
  arabicPt: number;
  arabicLineHeight: number;
  translitPt: number;
  englishPt: number;
  titlePt: number;
  metaPt: number;
}

/**
 * Predictable, print-tested typographic sizing (in real CSS pt units for 8.5" x 11" US Letter).
 * Ignores invisible Arabic diacritics so harakat-heavy duas are never falsely shrunk.
 */
export function computeCardTypography(input: {
  arabic: string;
  transliteration: string;
  translation: string;
  layout: SheetLayout;
  orientation: SheetOrientation;
  showTransliteration: boolean;
  arabicScale?: number;
  textScale?: number;
}): CardTypography {
  const arabicChars = countVisibleArabicChars(input.arabic);
  const translitChars = input.showTransliteration ? input.transliteration.trim().length : 0;
  const englishChars = input.translation.trim().length;

  // Estimate visual line load in English-equivalent characters
  const load = arabicChars * 1.35 + translitChars * 0.45 + englishChars * 0.55;

  let arabicBase1Up: number;
  let englishBase1Up: number;
  let translitBase1Up: number;
  let arabicLineHeight: number;

  if (load <= 80) {
    // Very short dua (e.g. Rabbi zidni ilma)
    arabicBase1Up = 42;
    englishBase1Up = 19;
    translitBase1Up = 15;
    arabicLineHeight = 1.95;
  } else if (load <= 175) {
    // Short–medium dua (e.g. Rabbana atina...)
    arabicBase1Up = 32;
    englishBase1Up = 16;
    translitBase1Up = 13;
    arabicLineHeight = 1.9;
  } else if (load <= 300) {
    // Medium–long dua
    arabicBase1Up = 26;
    englishBase1Up = 14;
    translitBase1Up = 11.5;
    arabicLineHeight = 1.85;
  } else if (load <= 460) {
    // Long dua
    arabicBase1Up = 21;
    englishBase1Up = 12;
    translitBase1Up = 10;
    arabicLineHeight = 1.8;
  } else {
    // Very long passage (e.g. Ayat al-Kursi + full translation)
    arabicBase1Up = 16.5;
    englishBase1Up = 10.5;
    translitBase1Up = 9;
    arabicLineHeight = 1.75;
  }

  const layoutFactor =
    input.layout === '4-up' ? 0.5 : input.layout === '2-up' ? 0.72 : 1;
  const landscapeFactor = input.layout === '1-up' && input.orientation === 'landscape' ? 0.9 : 1;

  const scale = layoutFactor * landscapeFactor;
  const arabicUserScale = input.arabicScale ?? 1;
  const textUserScale = input.textScale ?? 1;

  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    arabicPt: round1(Math.max(10, arabicBase1Up * scale * arabicUserScale)),
    arabicLineHeight,
    translitPt: round1(Math.max(6.5, translitBase1Up * scale * textUserScale)),
    englishPt: round1(Math.max(7.5, englishBase1Up * scale * textUserScale)),
    titlePt: input.layout === '4-up' ? 9.5 : input.layout === '2-up' ? 12 : 16,
    metaPt: input.layout === '4-up' ? 7 : input.layout === '2-up' ? 8.5 : 10.5,
  };
}
