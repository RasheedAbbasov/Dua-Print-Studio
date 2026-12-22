import type { QuranReference } from '../../shared/types.js';

export interface CanonicalQuranResult {
  arabic: string;
  translation: string;
  sourceLabel: string;
  quranRef: QuranReference;
  edition: string;
}

interface AlQuranEditionData {
  number: number;
  text: string;
  edition: {
    identifier: string;
    englishName: string;
  };
  surah: {
    number: number;
    englishName: string;
    name: string;
  };
  numberInSurah: number;
}

interface AlQuranResponse {
  code: number;
  status: string;
  data: AlQuranEditionData[];
}

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function toArabicDigits(num: number): string {
  return String(num)
    .split('')
    .map((d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d)
    .join('');
}

const MAX_AYAHS_PER_LOOKUP = 10;
const LOOKUP_TIMEOUT_MS = 6000;

const ayahCache = new Map<string, CanonicalQuranResult>();

export async function lookupCanonicalQuran(
  ref: QuranReference,
  edition = 'en.sahih',
  fetchImpl: typeof fetch = fetch,
): Promise<CanonicalQuranResult | null> {
  if (
    !Number.isInteger(ref.surah) ||
    ref.surah < 1 ||
    ref.surah > 114 ||
    !Number.isInteger(ref.startAyah) ||
    ref.startAyah < 1 ||
    !Number.isInteger(ref.endAyah) ||
    ref.endAyah < ref.startAyah
  ) {
    return null;
  }

  const endAyah = Math.min(ref.endAyah, ref.startAyah + MAX_AYAHS_PER_LOOKUP - 1);
  const safeEdition = /^[a-z0-9._-]+$/i.test(edition) ? edition : 'en.sahih';
  const cacheKey = `${ref.surah}:${ref.startAyah}-${endAyah}:${safeEdition}`;

  const cached = ayahCache.get(cacheKey);
  if (cached) return cached;

  const arabicParts: string[] = [];
  const translationParts: string[] = [];
  let surahName = ref.surahName ?? '';

  try {
    for (let ayah = ref.startAyah; ayah <= endAyah; ayah++) {
      const url = `https://api.alquran.cloud/v1/ayah/${ref.surah}:${ayah}/editions/quran-uthmani,${encodeURIComponent(safeEdition)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);

      try {
        const res = await fetchImpl(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return null;

        const body = (await res.json()) as AlQuranResponse;
        if (body.code !== 200 || !Array.isArray(body.data) || body.data.length < 2) {
          return null;
        }

        const arabicEdition = body.data.find((d) => d.edition?.identifier === 'quran-uthmani');
        const transEdition =
          body.data.find((d) => d.edition?.identifier === safeEdition) ??
          body.data.find((d) => d.edition?.identifier !== 'quran-uthmani');

        if (!arabicEdition?.text || !transEdition?.text) {
          return null;
        }

        if (!surahName && arabicEdition.surah?.englishName) {
          surahName = arabicEdition.surah.englishName;
        }

        const cleanArabic = arabicEdition.text.trim();
        arabicParts.push(
          endAyah > ref.startAyah ? `${cleanArabic} ﴿${toArabicDigits(ayah)}﴾` : cleanArabic,
        );
        translationParts.push(transEdition.text.trim());
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    return null;
  }

  const ayahLabel = endAyah > ref.startAyah ? `${ref.startAyah}–${endAyah}` : `${ref.startAyah}`;
  const sourceLabel = surahName
    ? `Surah ${surahName} (${ref.surah}:${ayahLabel})`
    : `Quran ${ref.surah}:${ayahLabel}`;

  const result: CanonicalQuranResult = {
    arabic: arabicParts.join(' '),
    translation: translationParts.join(' '),
    sourceLabel,
    quranRef: {
      surah: ref.surah,
      startAyah: ref.startAyah,
      endAyah,
      surahName: surahName || undefined,
    },
    edition: safeEdition,
  };

  if (ayahCache.size > 300) {
    const firstKey = ayahCache.keys().next().value;
    if (firstKey) ayahCache.delete(firstKey);
  }
  ayahCache.set(cacheKey, result);
  return result;
}

export function clearQuranCacheForTests(): void {
  ayahCache.clear();
}
