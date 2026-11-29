import { Search, Settings2, Sparkles } from 'lucide-react';

export default function Navbar({ onOpenSettings, hasAiKey }) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <Search className="w-4 h-4" />
          </div>
          <span className="text-base font-extrabold tracking-tight text-slate-900">
            Quick<span className="text-indigo-600">SEO</span>
          </span>
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
            100% Free • Zero Login
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
            hasAiKey
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          {hasAiKey ? (
            <>
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Gemini AI On</span>
            </>
          ) : (
            <>
              <Settings2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Free AI Key</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
