import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Eye, EyeOff, Lock } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { UsageSummary } from '../../shared/types';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface LoginGateProps {
  turnstileSiteKey?: string;
  onSuccess: (usage: UsageSummary) => void;
}

export function LoginGate({ turnstileSiteKey, onSuccess }: LoginGateProps) {
  const [accessCode, setAccessCode] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [showCode, setShowCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const widgetRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey || !widgetRef.current) return;

    let cancelled = false;
    const mountWidget = () => {
      if (cancelled || !widgetRef.current || !window.turnstile) return;
      if (widgetIdRef.current) return;
      widgetIdRef.current = window.turnstile.render(widgetRef.current, {
        sitekey: turnstileSiteKey,
        callback: (token) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = mountWidget;
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [turnstileSiteKey]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessCode.trim()) {
      setError('Please enter the teacher access code.');
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      setError('Please complete the verification check first.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.login(accessCode, rememberDevice, turnstileToken || undefined);
      onSuccess(res.usage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in. Please try again.');
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
        setTurnstileToken('');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] bg-studio-pattern flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-[#1F5A4A]/5 border border-[#E7DFD1] p-8 sm:p-10">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-[#1F5A4A] text-[#FAF7F2] flex items-center justify-center shadow-md mb-4">
            <BookOpen className="w-8 h-8" strokeWidth={1.75} />
          </div>
          <h1 className="text-2xl font-bold text-[#1E2421] tracking-tight">Dua Print Studio</h1>
          <p className="text-sm text-[#5A655F] mt-1.5 leading-relaxed">
            Turn Instagram dua screenshots into verified, beautifully formatted 8.5&quot; × 11&quot;
            classroom sheets.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="access-code"
              className="block text-sm font-semibold text-[#2A332E] mb-2"
            >
              Teacher Access Code
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6B7670] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="access-code"
                type={showCode ? 'text' : 'password'}
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                autoComplete="current-password"
                placeholder="Enter your code"
                className="w-full pl-10 pr-11 py-3 rounded-xl border border-[#D7CEBE] bg-[#FCFBF8] text-[#1E2421] text-base focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A] transition"
              />
              <button
                type="button"
                onClick={() => setShowCode((s) => !s)}
                aria-label={showCode ? 'Hide code' : 'Show code'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7670] hover:text-[#1F5A4A] p-1"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#49544E] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(e) => setRememberDevice(e.target.checked)}
              className="w-4 h-4 rounded border-[#C8BFB0] text-[#1F5A4A] focus:ring-[#1F5A4A]"
            />
            Remember this device for 30 days
          </label>

          {turnstileSiteKey && <div ref={widgetRef} className="flex justify-center pt-1" />}

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl bg-[#1F5A4A] hover:bg-[#17463A] disabled:opacity-60 text-white font-semibold text-base shadow-sm transition cursor-pointer"
          >
            {loading ? 'Signing in…' : 'Enter Studio'}
          </button>
        </form>

        <p className="text-center text-xs text-[#7D8781] mt-6">
          Protected to keep the family &amp; school API key safe.
        </p>
      </div>
    </div>
  );
}
