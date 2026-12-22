import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { JsonStore } from './storage.js';
import { BudgetExceededError, UsageGuard } from './usageGuard.js';

async function makeTempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'dua-usage-test-'));
}

test('UsageGuard enforces request cap and supports reconcile/refund', async () => {
  const dir = await makeTempDir();
  try {
    const store = new JsonStore(dir);
    let day = '2026-12-22';
    const guard = new UsageGuard(store, { dailyRequestCap: 2, dailyTokenCap: 10000 }, () => day);

    await guard.reserve(4000);
    await guard.reconcile(4000, 1500);
    let summary = await guard.getSummary();
    assert.equal(summary.requestsUsed, 1);
    assert.equal(summary.tokensUsed, 1500);
    assert.equal(summary.remainingRequests, 1);

    await guard.reserve(3000);
    await assert.rejects(() => guard.reserve(1000), BudgetExceededError);

    // Refund restores the reserved slot
    await guard.refund(3000);
    summary = await guard.getSummary();
    assert.equal(summary.requestsUsed, 1);
    assert.equal(summary.tokensUsed, 1500);

    // Rolling over UTC date resets counters
    day = '2026-12-23';
    summary = await guard.getSummary();
    assert.equal(summary.requestsUsed, 0);
    assert.equal(summary.tokensUsed, 0);
    assert.equal(summary.remainingRequests, 2);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('UsageGuard enforces daily token cap', async () => {
  const dir = await makeTempDir();
  try {
    const store = new JsonStore(dir);
    const guard = new UsageGuard(store, { dailyRequestCap: 50, dailyTokenCap: 5000 }, () => '2026-12-22');

    await guard.reserve(3500);
    await assert.rejects(() => guard.reserve(2000), BudgetExceededError);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
