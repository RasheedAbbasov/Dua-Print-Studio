import type {
  AuthStateResponse,
  DuaRecord,
  ProcessResponse,
  QuranReference,
  RecheckResponse,
  UsageSummary,
} from '../../shared/types';

export class ApiError extends Error {
  readonly status: number;
  readonly usage?: UsageSummary;

  constructor(message: string, status: number, usage?: UsageSummary) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.usage = usage;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    usage?: UsageSummary;
  } & T;

  if (!res.ok) {
    throw new ApiError(
      data.error || `Request failed (${res.status}). Please try again.`,
      res.status,
      data.usage,
    );
  }
  return data;
}

export const api = {
  getAuthState(): Promise<AuthStateResponse> {
    return requestJson<AuthStateResponse>('/api/auth/me');
  },

  login(
    accessCode: string,
    rememberDevice: boolean,
    turnstileToken?: string,
  ): Promise<{ authenticated: boolean; usage: UsageSummary }> {
    return requestJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessCode, rememberDevice, turnstileToken }),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return requestJson('/api/auth/logout', { method: 'POST' });
  },

  getUsage(): Promise<UsageSummary> {
    return requestJson('/api/usage');
  },

  processScreenshot(
    imageBlob: Blob,
    fileName: string,
    language: string,
  ): Promise<ProcessResponse> {
    const form = new FormData();
    form.append('image', imageBlob, fileName);
    form.append('language', language);
    return requestJson<ProcessResponse>('/api/process', {
      method: 'POST',
      body: form,
    });
  },

  processText(text: string, language: string): Promise<ProcessResponse> {
    return requestJson<ProcessResponse>('/api/process-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
    });
  },

  recheckDua(payload: {
    arabic: string;
    translation: string;
    transliteration: string;
    sourceLabel: string;
    existingImageTranslation?: string;
    quranRef?: QuranReference;
    language?: string;
  }): Promise<RecheckResponse> {
    return requestJson<RecheckResponse>('/api/recheck', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  getLibrary(query = ''): Promise<{ items: DuaRecord[] }> {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    return requestJson<{ items: DuaRecord[] }>(`/api/library${qs}`);
  },

  saveToLibrary(dua: DuaRecord): Promise<{ item: DuaRecord }> {
    return requestJson<{ item: DuaRecord }>('/api/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dua),
    });
  },

  deleteFromLibrary(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/library/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
