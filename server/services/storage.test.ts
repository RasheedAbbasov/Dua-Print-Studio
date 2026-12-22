import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { DuaRecord } from '../../shared/types.js';
import { JsonStore } from './storage.js';

function makeDua(id: string, title = 'Test Dua'): DuaRecord {
  const now = new Date().toISOString();
  return {
    id,
    title,
    arabic: 'رَبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidni ilma',
    translation: 'My Lord, increase me in knowledge.',
    classification: 'quran',
    sourceLabel: 'Surah Taha (20:114)',
    verification: {
      status: 'verified_quran',
      confidence: 100,
      summary: 'Matched canonical Quran text.',
      issues: [],
      screenshotTranslationMatch: 'none_in_image',
      canonicalSourceUsed: true,
      checkedAt: now,
    },
    tags: ['study'],
    createdAt: now,
    updatedAt: now,
  };
}

test('JsonStore handles concurrent library writes without corruption', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dua-storage-test-'));
  try {
    const store = new JsonStore(dir);
    await Promise.all([
      store.upsertLibraryItem(makeDua('1', 'One')),
      store.upsertLibraryItem(makeDua('2', 'Two')),
      store.upsertLibraryItem(makeDua('3', 'Three')),
    ]);

    const items = await store.getLibrary();
    assert.equal(items.length, 3);

    const removed = await store.deleteLibraryItem('2');
    assert.equal(removed, true);
    const afterDelete = await store.getLibrary();
    assert.equal(afterDelete.length, 2);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('JsonStore prunes cache entries past max limit', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dua-cache-test-'));
  try {
    const store = new JsonStore(dir);
    for (let i = 1; i <= 5; i++) {
      await store.setCacheEntry(`k${i}`, makeDua(String(i)), 3);
      await new Promise((r) => setTimeout(r, 5));
    }

    assert.equal(await store.getCacheEntry('k1'), null);
    assert.equal(await store.getCacheEntry('k2'), null);
    assert.notEqual(await store.getCacheEntry('k5'), null);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
