import fs from 'node:fs/promises';
import path from 'node:path';
import type { DuaRecord } from '../../shared/types.js';

export interface CacheEntry {
  key: string;
  dua: DuaRecord;
  cachedAt: string;
}

export interface UsageFileData {
  dateUtc: string;
  requestsUsed: number;
  tokensUsed: number;
}

const MAX_CACHE_ENTRIES = 500;

export class JsonStore {
  private readonly dir: string;
  private readonly queues = new Map<string, Promise<unknown>>();

  constructor(dataDir: string) {
    this.dir = dataDir;
  }

  private filePath(name: string): string {
    return path.join(this.dir, name);
  }

  private enqueue<T>(fileName: string, task: () => Promise<T>): Promise<T> {
    const prev = this.queues.get(fileName) ?? Promise.resolve();
    const next = prev.then(task, task);
    this.queues.set(
      fileName,
      next.catch(() => undefined),
    );
    return next;
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.dir, { recursive: true });
  }

  private async readJson<T>(fileName: string, fallback: T): Promise<T> {
    try {
      const raw = await fs.readFile(this.filePath(fileName), 'utf8');
      return JSON.parse(raw) as T;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT') return fallback;
      console.error(`[storage] Failed reading ${fileName}, using fallback:`, err);
      return fallback;
    }
  }

  private async writeJsonAtomic(fileName: string, data: unknown): Promise<void> {
    await this.ensureDir();
    const target = this.filePath(fileName);
    const tmp = `${target}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmp, target);
  }

  async getLibrary(): Promise<DuaRecord[]> {
    return this.enqueue('library.json', async () => {
      return this.readJson<DuaRecord[]>('library.json', []);
    });
  }

  async upsertLibraryItem(record: DuaRecord): Promise<DuaRecord> {
    return this.enqueue('library.json', async () => {
      const items = await this.readJson<DuaRecord[]>('library.json', []);
      const idx = items.findIndex((i) => i.id === record.id);
      if (idx >= 0) {
        items[idx] = record;
      } else {
        items.unshift(record);
      }
      await this.writeJsonAtomic('library.json', items);
      return record;
    });
  }

  async deleteLibraryItem(id: string): Promise<boolean> {
    return this.enqueue('library.json', async () => {
      const items = await this.readJson<DuaRecord[]>('library.json', []);
      const next = items.filter((i) => i.id !== id);
      if (next.length === items.length) return false;
      await this.writeJsonAtomic('library.json', next);
      return true;
    });
  }

  async getCacheEntry(key: string): Promise<CacheEntry | null> {
    return this.enqueue('cache.json', async () => {
      const entries = await this.readJson<Record<string, CacheEntry>>('cache.json', {});
      return entries[key] ?? null;
    });
  }

  async setCacheEntry(key: string, dua: DuaRecord, maxEntries = MAX_CACHE_ENTRIES): Promise<void> {
    return this.enqueue('cache.json', async () => {
      const entries = await this.readJson<Record<string, CacheEntry>>('cache.json', {});
      entries[key] = {
        key,
        dua,
        cachedAt: new Date().toISOString(),
      };
      const keys = Object.keys(entries);
      if (keys.length > maxEntries) {
        const sorted = keys.sort((a, b) =>
          (entries[a]?.cachedAt ?? '').localeCompare(entries[b]?.cachedAt ?? ''),
        );
        const removeCount = sorted.length - maxEntries;
        for (let i = 0; i < removeCount; i++) {
          const k = sorted[i];
          if (k) delete entries[k];
        }
      }
      await this.writeJsonAtomic('cache.json', entries);
    });
  }

  async updateUsage(
    mutator: (current: UsageFileData) => UsageFileData,
    defaultDateUtc: string,
  ): Promise<UsageFileData> {
    return this.enqueue('usage.json', async () => {
      const current = await this.readJson<UsageFileData>('usage.json', {
        dateUtc: defaultDateUtc,
        requestsUsed: 0,
        tokensUsed: 0,
      });
      const next = mutator(current);
      await this.writeJsonAtomic('usage.json', next);
      return next;
    });
  }

  async getUsage(defaultDateUtc: string): Promise<UsageFileData> {
    return this.enqueue('usage.json', async () => {
      return this.readJson<UsageFileData>('usage.json', {
        dateUtc: defaultDateUtc,
        requestsUsed: 0,
        tokensUsed: 0,
      });
    });
  }
}
