export type DuaClassification = 'quran' | 'hadith_dua' | 'general_dua' | 'unknown';

export type VerificationStatus = 'verified_quran' | 'verified_high' | 'needs_review';

export type ScreenshotTranslationMatch = 'matches' | 'minor_diff' | 'major_diff' | 'none_in_image';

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
