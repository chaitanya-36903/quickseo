import { ArrowRight, CheckCircle2, Sparkles, Zap } from 'lucide-react';
import { TOOLS } from '../utils/toolsConfig';

export default function HomeGrid({ onSelectTool }) {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      {/* Crisp Hero Header — Zero Clutter */}
      <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-4">
          <Zap className="w-3.5 h-3.5" />
          <span>Zero Login • Runs Instantly in Your Browser • 100% Free</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
          Simple SEO fixes for{' '}
          <span className="text-indigo-600">small businesses</span> & creators
        </h1>
        <p className="mt-3.5 text-base sm:text-lg text-slate-600 leading-relaxed">
          Pick a tool below to fix cut-off search titles, structure messy drafts, remove robotic AI fluff, or write
          your local Google Business kit—with plain-English coaching at every step.
        </p>
      </div>

      {/* 4 Clickable iLovePDF-Style Micro-Tool Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              className={`group text-left bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between ${tool.accent.borderHover}`}
            >
              <div>
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div
                    className={`w-14 h-14 rounded-2xl ${tool.accent.bg} ${tool.accent.text} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200`}
                  >
                    <Icon className="w-7 h-7 stroke-[2.2]" />
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase ${tool.accent.badge}`}
                  >
                    {tool.badge}
                  </span>
                </div>

                <h2 className="text-xl font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                  {tool.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{tool.benefit}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 truncate">{tool.problem}</span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${tool.accent.text} group-hover:translate-x-0.5 transition-transform`}
                >
                  Open Tool
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Subtle Trust Strip */}
      <div className="mt-10 sm:mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          Live 0–100 SEO Score
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          Built-in Beginner SEO Coach
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          One-Click Copy on Every Output
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-indigo-500" />
          Optional Free Gemini AI Boost
        </span>
      </div>
    </main>
  );
}
