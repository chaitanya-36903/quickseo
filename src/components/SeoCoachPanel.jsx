import { AlertTriangle, CheckCircle2, GraduationCap, XCircle } from 'lucide-react';
import SeoScoreGauge from './SeoScoreGauge';

export default function SeoCoachPanel({
  score = 0,
  scoreTitle = 'Live SEO Score',
  scoreSubtitle = 'Instant Rule Check',
  checks = [],
  extraMetric = null,
}) {
  return (
    <aside className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <SeoScoreGauge score={score} title={scoreTitle} subtitle={scoreSubtitle} />
        {extraMetric && (
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2.5 text-left sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {extraMetric.label}
            </p>
            <p className="text-xl font-extrabold text-slate-900 mt-0.5">{extraMetric.value}</p>
            {extraMetric.hint && <p className="text-xs text-slate-500">{extraMetric.hint}</p>}
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 leading-tight">SEO Coach</h4>
            <p className="text-xs text-slate-500">Plain-English guide to why each fix helps you rank</p>
          </div>
        </div>

        <ul className="space-y-2.5">
          {checks.map((item) => {
            const isPass = item.status === 'pass';
            const isWarn = item.status === 'warn';
            return (
              <li
                key={item.id}
                className={`rounded-xl border p-3 transition-colors ${
                  isPass
                    ? 'bg-emerald-50/50 border-emerald-200/70'
                    : isWarn
                      ? 'bg-amber-50/60 border-amber-200/70'
                      : 'bg-rose-50/60 border-rose-200/70'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {isPass ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : isWarn ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 leading-snug">{item.label}</p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.why}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
