import test from 'node:test';
import assert from 'node:assert/strict';
import { clearQuranCacheForTests, lookupCanonicalQuran } from './quranApi.js';

test('lookupCanonicalQuran fetches single ayah and formats sourceLabel', async () => {
  clearQuranCacheForTests();
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        code: 200,
        status: 'OK',
        data: [
          {
            number: 2462,
            text: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
            edition: { identifier: 'quran-uthmani', englishName: 'Uthmani' },
            surah: { number: 20, englishName: 'Taha', name: 'طه' },
            numberInSurah: 114,
          },
          {
            number: 2462,
            text: 'And say, "My Lord, increase me in knowledge."',
            edition: { identifier: 'en.sahih', englishName: 'Sahih International' },
            surah: { number: 20, englishName: 'Taha', name: 'طه' },
            numberInSurah: 114,
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );

  const res = await lookupCanonicalQuran(
    { surah: 20, startAyah: 114, endAyah: 114 },
    'en.sahih',
    mockFetch,
  );
  assert.ok(res);
  assert.equal(res.sourceLabel, 'Surah Taha (20:114)');
  assert.equal(res.arabic, 'وَقُل رَّبِّ زِدْنِي عِلْمًا');
  assert.equal(res.translation, 'And say, "My Lord, increase me in knowledge."');
});

test('lookupCanonicalQuran handles network errors gracefully', async () => {
  clearQuranCacheForTests();
  const failingFetch: typeof fetch = async () => {
    throw new Error('offline');
  };

  const res = await lookupCanonicalQuran(
    { surah: 2, startAyah: 255, endAyah: 255 },
    'en.sahih',
    failingFetch,
  );
  assert.equal(res, null);
});

test('lookupCanonicalQuran supports Turkish tr.diyanet edition', async () => {
  clearQuranCacheForTests();
  const mockFetch: typeof fetch = async (input) => {
    assert.ok(String(input).includes('tr.diyanet'));
    return new Response(
      JSON.stringify({
        code: 200,
        status: 'OK',
        data: [
          {
            number: 2462,
            text: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
            edition: { identifier: 'quran-uthmani', englishName: 'Uthmani' },
            surah: { number: 20, englishName: 'Taha', name: 'طه' },
            numberInSurah: 114,
          },
          {
            number: 2462,
            text: 'Rabbim, ilmimi artır, de.',
            edition: { identifier: 'tr.diyanet', englishName: 'Diyanet Isleri' },
            surah: { number: 20, englishName: 'Taha', name: 'طه' },
            numberInSurah: 114,
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const res = await lookupCanonicalQuran(
    { surah: 20, startAyah: 114, endAyah: 114 },
    'tr.diyanet',
    mockFetch,
  );
  assert.ok(res);
  assert.equal(res.edition, 'tr.diyanet');
  assert.equal(res.translation, 'Rabbim, ilmimi artır, de.');
});

test('lookupCanonicalQuran supports Russian ru.kuliev edition', async () => {
  clearQuranCacheForTests();
  const mockFetch: typeof fetch = async (input) => {
    assert.ok(String(input).includes('ru.kuliev'));
    return new Response(
      JSON.stringify({
        code: 200,
        status: 'OK',
        data: [
          {
            number: 2462,
            text: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
            edition: { identifier: 'quran-uthmani', englishName: 'Uthmani' },
            surah: { number: 20, englishName: 'Taha', name: 'طه' },
            numberInSurah: 114,
          },
          {
            number: 2462,
            text: 'И скажи: «Господи! Приумножь мои знания».',
            edition: { identifier: 'ru.kuliev', englishName: 'Elmir Kuliev' },
            surah: { number: 20, englishName: 'Taha', name: 'طه' },
            numberInSurah: 114,
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const res = await lookupCanonicalQuran(
    { surah: 20, startAyah: 114, endAyah: 114 },
    'ru.kuliev',
    mockFetch,
  );
  assert.ok(res);
  assert.equal(res.edition, 'ru.kuliev');
  assert.equal(res.translation, 'И скажи: «Господи! Приумножь мои знания».');
});
