import { useEffect, useRef, useState } from 'react';
import { BookOpen, Library, LogOut, PlusCircle } from 'lucide-react';
import { api } from './api/client';
import { LibraryDrawer } from './components/LibraryDrawer';
import { LoginGate } from './components/LoginGate';
import { PrintDesigner } from './components/PrintDesigner';
import { ReviewEditor } from './components/ReviewEditor';
import { UploadPanel } from './components/UploadPanel';
import type { DuaRecord, UsageSummary } from '../shared/types';

type View = 'upload' | 'review' | 'print' | 'library';

export function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | undefined>();
  const [usage, setUsage] = useState<UsageSummary | null>(null);

  const [view, setView] = useState<View>('upload');
  const [currentDua, setCurrentDua] = useState<DuaRecord | null>(null);
  const [wasCached, setWasCached] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>();
  const previewUrlRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    api
      .getAuthState()
      .then((res) => {
        setAuthenticated(res.authenticated);
        setTurnstileSiteKey(res.turnstileSiteKey);
        if (res.usage) setUsage(res.usage);
      })
      .catch(() => {
        setAuthenticated(false);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  function clearPreviewUrl() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(undefined);
    }
  }

  function handleStartOver() {
    clearPreviewUrl();
    setCurrentDua(null);
    setWasCached(false);
    setSavedId(null);
    setView('upload');
  }

  async function handleLogout() {
    await api.logout().catch(() => undefined);
    clearPreviewUrl();
    setCurrentDua(null);
    setAuthenticated(false);
    setView('upload');
  }

  async function handleSaveCurrent() {
    if (!currentDua) return;
    const res = await api.saveToLibrary(currentDua);
    setCurrentDua(res.item);
    setSavedId(res.item.id);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center text-sm text-[#5A655F]">
        Loading Dua Print Studio…
      </div>
    );
  }

  if (!authenticated) {
    return (
      <LoginGate
        turnstileSiteKey={turnstileSiteKey}
        onSuccess={(nextUsage) => {
          setUsage(nextUsage);
          setAuthenticated(true);
        }}
      />
    );
  }

  const showStepper = view === 'upload' || view === 'review' || view === 'print';
  const stepIndex = view === 'upload' ? 0 : view === 'review' ? 1 : 2;

  return (
    <div className="min-h-screen bg-[#FAF7F2] bg-studio-pattern print-only-root flex flex-col">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 bg-[#FAF7F2]/90 backdrop-blur border-b border-[#E7DFD1]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleStartOver}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#1F5A4A] text-white flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-[#1E2421] text-base block">Dua Print Studio</span>
              <span className="text-[11px] text-[#6B7670] hidden sm:block">
                Verified 8.5&quot; × 11&quot; Classroom Prints
              </span>
            </div>
          </button>

          <nav className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleStartOver}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                showStepper
                  ? 'bg-[#1F5A4A]/10 text-[#1F5A4A]'
                  : 'text-[#5A655F] hover:bg-[#EFE9DD]'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">New Dua</span>
            </button>
            <button
              type="button"
              onClick={() => setView('library')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                view === 'library'
                  ? 'bg-[#1F5A4A]/10 text-[#1F5A4A]'
                  : 'text-[#5A655F] hover:bg-[#EFE9DD]'
              }`}
            >
              <Library className="w-4 h-4" />
              <span>Library</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign out"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-[#6B7670] hover:bg-[#EFE9DD] hover:text-[#1E2421] transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 print-only-root">
        {showStepper && (
          <div className="no-print flex items-center justify-center gap-2 sm:gap-4 mb-8">
            {['1. Upload', '2. Review & Check', '3. Design & Print'].map((label, idx) => (
              <div key={label} className="flex items-center gap-2 sm:gap-4">
                <button
                  type="button"
                  disabled={idx > 0 && !currentDua}
                  onClick={() => {
                    if (idx === 0) setView('upload');
                    else if (idx === 1 && currentDua) setView('review');
                    else if (idx === 2 && currentDua) setView('print');
                  }}
                  className={`px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition ${
                    idx === stepIndex
                      ? 'bg-[#1F5A4A] text-white shadow-sm'
                      : idx < stepIndex
                        ? 'bg-emerald-100 text-emerald-900 cursor-pointer'
                        : 'bg-[#EFE9DD] text-[#7D8781]'
                  } ${idx > 0 && !currentDua ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                >
                  {label}
                </button>
                {idx < 2 && <div className="w-4 sm:w-8 h-px bg-[#D7CEBE]" />}
              </div>
            ))}
          </div>
        )}

        {view === 'upload' && (
          <UploadPanel
            usage={usage}
            onUsageUpdate={setUsage}
            onProcessed={({ dua, cached, usage: nextUsage, previewUrl: nextPreview }) => {
              clearPreviewUrl();
              setCurrentDua(dua);
              setWasCached(cached);
              setSavedId(null);
              setUsage(nextUsage);
              setPreviewUrl(nextPreview);
              setView('review');
            }}
          />
        )}

        {view === 'review' && currentDua && (
          <ReviewEditor
            dua={currentDua}
            cached={wasCached}
            previewUrl={previewUrl}
            onChange={(next) => {
              setCurrentDua(next);
              if (savedId === next.id) setSavedId(null);
            }}
            onUsageUpdate={setUsage}
            onContinue={() => setView('print')}
            onStartOver={handleStartOver}
          />
        )}

        {view === 'print' && currentDua && (
          <PrintDesigner
            dua={currentDua}
            isSaved={savedId === currentDua.id}
            onSave={handleSaveCurrent}
            onBack={() => setView('review')}
          />
        )}

        {view === 'library' && (
          <LibraryDrawer
            onOpenPrint={(dua) => {
              clearPreviewUrl();
              setCurrentDua(dua);
              setWasCached(true);
              setSavedId(dua.id);
              setView('print');
            }}
            onOpenEdit={(dua) => {
              clearPreviewUrl();
              setCurrentDua(dua);
              setWasCached(true);
              setSavedId(dua.id);
              setView('review');
            }}
          />
        )}
      </main>
    </div>
  );
}
