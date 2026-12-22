import { useEffect, useState } from 'react';
import { BookOpen, Pencil, Printer, Search, Trash2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { VerificationBadge } from './VerificationBadge';
import { getLanguageOption, type DuaRecord } from '../../shared/types';

interface LibraryDrawerProps {
  onOpenPrint: (dua: DuaRecord) => void;
  onOpenEdit: (dua: DuaRecord) => void;
}

export function LibraryDrawer({ onOpenPrint, onOpenEdit }: LibraryDrawerProps) {
  const [items, setItems] = useState<DuaRecord[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadLibrary(search: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLibrary(search);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load saved duas.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLibrary(query);
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  async function handleDelete(id: string, title: string) {
    if (!window.confirm(`Remove "${title}" from the saved library?`)) return;
    try {
      await api.deleteFromLibrary(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete item.');
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#1E2421]">Saved Classroom Library</h2>
          <p className="text-sm text-[#5A655F]">
            Reprint or edit any saved dua anytime — uses <strong>0 API tokens</strong>.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#6B7670] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, tag, or wording…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D7CEBE] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1F5A4A]/30 focus:border-[#1F5A4A]"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E7DFD1] p-12 text-center text-sm text-[#6B7670]">
          Loading saved duas…
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E7DFD1] p-12 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-[#C4A258] mx-auto" strokeWidth={1.5} />
          <p className="font-semibold text-[#1E2421]">
            {query ? 'No saved duas match that search.' : 'No saved duas yet.'}
          </p>
          <p className="text-sm text-[#6B7670]">
            Upload a screenshot and click &ldquo;Save to Library&rdquo; on the print screen to keep
            it here for easy reprinting.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-[#E7DFD1] p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-[#1E2421] leading-snug">{item.title}</h3>
                  <VerificationBadge report={item.verification} compact />
                </div>

                <p
                  dir="rtl"
                  className="font-arabic-amiri text-xl leading-[1.9] text-[#1E2421] line-clamp-2 text-right"
                >
                  {item.arabic}
                </p>

                <p
                  dir={getLanguageOption(item.translationLanguage).rtl ? 'rtl' : 'ltr'}
                  className={`text-sm text-[#49544E] line-clamp-2 ${
                    getLanguageOption(item.translationLanguage).rtl ? 'text-right' : ''
                  }`}
                >
                  &ldquo;{item.translation}&rdquo;
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-xs font-semibold text-[#1F5A4A]">{item.sourceLabel}</span>
                  {item.translationLanguage && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 uppercase">
                      {item.translationLanguage}
                    </span>
                  )}
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] px-2 py-0.5 rounded-full bg-[#F3EEE4] text-[#5A655F]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F0EAE0]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenPrint(item)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F5A4A] hover:bg-[#17463A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEdit(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DED5C5] hover:bg-[#F5F0E6] text-[#49544E] text-xs font-semibold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id, item.title)}
                  aria-label={`Delete ${item.title}`}
                  className="p-2 rounded-xl text-[#8A948E] hover:text-red-700 hover:bg-red-50 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
