import type { UsageSummary } from '../../shared/types.js';
import type { JsonStore, UsageFileData } from './storage.js';

export interface UsageLimits {
  dailyRequestCap: number;
  dailyTokenCap: number;
}

export class BudgetExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BudgetExceededError';
  }
}

export function getTodayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export class UsageGuard {
  private readonly store: JsonStore;
  private readonly limits: UsageLimits;
  private readonly dateFn: () => string;

  constructor(store: JsonStore, limits: UsageLimits, dateFn: () => string = getTodayUtc) {
    this.store = store;
    this.limits = limits;
    this.dateFn = dateFn;
  }

  private normalize(data: UsageFileData): UsageFileData {
    const today = this.dateFn();
    if (data.dateUtc !== today) {
      return { dateUtc: today, requestsUsed: 0, tokensUsed: 0 };
    }
    return data;
  }

  private toSummary(data: UsageFileData): UsageSummary {
    const normalized = this.normalize(data);
    return {
      dateUtc: normalized.dateUtc,
      requestsUsed: normalized.requestsUsed,
      requestsCap: this.limits.dailyRequestCap,
      tokensUsed: normalized.tokensUsed,
      tokensCap: this.limits.dailyTokenCap,
      remainingRequests: Math.max(0, this.limits.dailyRequestCap - normalized.requestsUsed),
    };
  }

  async getSummary(): Promise<UsageSummary> {
    const data = await this.store.getUsage(this.dateFn());
    return this.toSummary(data);
  }

  async reserve(estimatedTokens: number): Promise<UsageSummary> {
    const today = this.dateFn();
    let deniedReason: string | null = null;

    const updated = await this.store.updateUsage((raw) => {
      const cur = this.normalize(raw);
      if (cur.requestsUsed >= this.limits.dailyRequestCap) {
        deniedReason =
          'Daily AI processing limit has been reached for today. Saved duas can still be reprinted anytime!';
        return cur;
      }
      if (cur.tokensUsed + estimatedTokens > this.limits.dailyTokenCap) {
        deniedReason =
          'Daily token budget has been reached to protect the API key. It will automatically reset at midnight UTC.';
        return cur;
      }
      return {
        dateUtc: today,
        requestsUsed: cur.requestsUsed + 1,
        tokensUsed: cur.tokensUsed + estimatedTokens,
      };
    }, today);

    if (deniedReason) {
      throw new BudgetExceededError(deniedReason);
    }

    return this.toSummary(updated);
  }

  async reconcile(reservedTokens: number, actualTokens: number): Promise<UsageSummary> {
    const today = this.dateFn();
    const safeActual = Math.max(0, Math.floor(actualTokens));

    const updated = await this.store.updateUsage((raw) => {
      const cur = this.normalize(raw);
      return {
        dateUtc: cur.dateUtc,
        requestsUsed: cur.requestsUsed,
        tokensUsed: Math.max(0, cur.tokensUsed - reservedTokens + safeActual),
      };
    }, today);

    return this.toSummary(updated);
  }

  async refund(reservedTokens: number): Promise<UsageSummary> {
    const today = this.dateFn();

    const updated = await this.store.updateUsage((raw) => {
      const cur = this.normalize(raw);
      return {
        dateUtc: cur.dateUtc,
        requestsUsed: Math.max(0, cur.requestsUsed - 1),
        tokensUsed: Math.max(0, cur.tokensUsed - reservedTokens),
      };
    }, today);

    return this.toSummary(updated);
  }
}
