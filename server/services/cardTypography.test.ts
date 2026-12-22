import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCardTypography, countVisibleArabicChars } from '../../src/utils/cardTypography.js';

test('countVisibleArabicChars ignores Arabic diacritics (harakat)', () => {
  const withHarakat = 'وَقُل رَّبِّ زِدْنِي عِلْمًا';
  const withoutHarakat = 'وقل رب زدني علما';
  assert.equal(countVisibleArabicChars(withHarakat), countVisibleArabicChars(withoutHarakat));
});

test('computeCardTypography gives generous readable pt sizes for short, medium, and long duas', () => {
  const short = computeCardTypography({
    arabic: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidni ilma',
    translation: 'Rabbim, ilmimi artır.',
    layout: '1-up',
    orientation: 'portrait',
    showTransliteration: true,
  });
  assert.ok(short.arabicPt >= 38 && short.arabicPt <= 44, `short arabicPt=${short.arabicPt}`);
  assert.ok(short.englishPt >= 17 && short.englishPt <= 21, `short englishPt=${short.englishPt}`);

  const medium = computeCardTypography({
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina azaban-nar.',
    translation: 'Rabbimiz! Bize dünyada da iyilik ver, ahirette de iyilik ver ve bizi ateş azabından koru.',
    layout: '1-up',
    orientation: 'portrait',
    showTransliteration: true,
  });
  assert.ok(medium.arabicPt >= 25 && medium.arabicPt <= 35, `medium arabicPt=${medium.arabicPt}`);
  assert.ok(medium.englishPt >= 13 && medium.englishPt <= 17, `medium englishPt=${medium.englishPt}`);

  const fourUp = computeCardTypography({
    arabic: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidni ilma',
    translation: 'Rabbim, ilmimi artır.',
    layout: '4-up',
    orientation: 'portrait',
    showTransliteration: true,
  });
  assert.ok(fourUp.arabicPt < short.arabicPt);
  assert.ok(fourUp.arabicPt >= 18);
});
