export type DuaClassification = 'quran' | 'hadith_dua' | 'general_dua' | 'unknown';

export type VerificationStatus = 'verified_quran' | 'verified_high' | 'needs_review';

export type ScreenshotTranslationMatch = 'matches' | 'minor_diff' | 'major_diff' | 'none_in_image';

export type TranslationLanguage = 'tr' | 'en' | 'az' | 'ru' | 'ur' | 'fr' | 'id';

export interface LanguageOption {
  code: TranslationLanguage;
  label: string;
  englishName: string;
  nativeName: string;
  quranEdition: string;
  rtl: boolean;
  transliterationStyle: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  {
    code: 'tr',
    label: 'Türkçe (Turkish)',
    englishName: 'Turkish',
    nativeName: 'Türkçe',
    quranEdition: 'tr.diyanet',
    rtl: false,
    transliterationStyle: 'Turkish phonetic spelling (Türkçe okunuş)',
  },
  {
    code: 'en',
    label: 'English',
    englishName: 'English',
    nativeName: 'English',
    quranEdition: 'en.sahih',
    rtl: false,
    transliterationStyle: 'English phonetic transliteration',
  },
  {
    code: 'az',
    label: 'Azərbaycanca (Azerbaijani)',
    englishName: 'Azerbaijani',
    nativeName: 'Azərbaycanca',
    quranEdition: 'az.mammadaliyev',
    rtl: false,
    transliterationStyle: 'Azerbaijani phonetic spelling',
  },
  {
    code: 'ru',
    label: 'Русский (Russian)',
    englishName: 'Russian',
    nativeName: 'Русский',
    quranEdition: 'ru.kuliev',
    rtl: false,
    transliterationStyle: 'Russian Cyrillic phonetic transliteration (транскрипция кириллицей)',
  },
  {
    code: 'ur',
    label: 'اردو (Urdu)',
    englishName: 'Urdu',
    nativeName: 'اردو',
    quranEdition: 'ur.jalandhry',
    rtl: true,
    transliterationStyle: 'simple Latin-script phonetic pronunciation',
  },
  {
    code: 'fr',
    label: 'Français (French)',
    englishName: 'French',
    nativeName: 'Français',
    quranEdition: 'fr.hamidullah',
    rtl: false,
    transliterationStyle: 'French phonetic transliteration',
  },
  {
    code: 'id',
    label: 'Bahasa Indonesia',
    englishName: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    quranEdition: 'id.indonesian',
    rtl: false,
    transliterationStyle: 'Indonesian phonetic transliteration',
  },
] as const;

export const DEFAULT_LANGUAGE: TranslationLanguage = 'tr';

export function getLanguageOption(code?: string): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0]!
  );
}

export interface QuranReference {
  surah: number;
  startAyah: number;
  endAyah: number;
  surahName?: string;
}

export interface VerificationReport {
  status: VerificationStatus;
  confidence: number;
  summary: string;
  issues: string[];
  screenshotTranslationMatch: ScreenshotTranslationMatch;
  canonicalSourceUsed: boolean;
  canonicalEdition?: string;
  suggestedArabic?: string;
  suggestedTranslation?: string;
  checkedAt: string;
}

export interface DuaRecord {
  id: string;
  imageHash?: string;
  translationLanguage?: TranslationLanguage;
  title: string;
  occasion?: string;
  arabic: string;
  transliteration: string;
  translation: string;
  existingImageTranslation?: string;
  classification: DuaClassification;
  sourceLabel: string;
  quranRef?: QuranReference;
  verification: VerificationReport;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type PrintTemplate = 'archway' | 'botanical' | 'minimal' | 'gold-frame';
export type ColorMode = 'color' | 'bw';
export type AccentTheme = 'emerald' | 'navy' | 'plum' | 'terracotta' | 'slate';
export type SheetLayout = '1-up' | '2-up' | '4-up';
export type SheetOrientation = 'portrait' | 'landscape';
export type ArabicFontChoice = 'Amiri' | 'Scheherazade New';
export type WorksheetMode = 'none' | 'draw' | 'practice';

export interface PrintSettings {
  template: PrintTemplate;
  colorMode: ColorMode;
  accentTheme: AccentTheme;
  layout: SheetLayout;
  orientation: SheetOrientation;
  arabicFont: ArabicFontChoice;
  arabicScale: number;
  showTransliteration: boolean;
  showSource: boolean;
  showTitle: boolean;
  showStudentNameLine: boolean;
  showQrCode: boolean;
  worksheetMode: WorksheetMode;
  schoolFooter: string;
}

export interface UsageSummary {
  dateUtc: string;
  requestsUsed: number;
  requestsCap: number;
  tokensUsed: number;
  tokensCap: number;
  remainingRequests: number;
}

export interface AuthStateResponse {
  authenticated: boolean;
  usage?: UsageSummary;
  turnstileSiteKey?: string;
}

export interface ProcessResponse {
  dua: DuaRecord;
  cached: boolean;
  usage: UsageSummary;
}

export interface RecheckResponse {
  verification: VerificationReport;
  canonicalApplied?: {
    arabic: string;
    translation: string;
    sourceLabel: string;
    quranRef: QuranReference;
  };
  usage: UsageSummary;
}
