export default function SeoScoreGauge({
  score = 0,
  title = 'Live SEO Score',
  subtitle = 'Rule-based score',
  size = 108,
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  let strokeColor = '#ef4444'; // red-500
  let badgeBg = 'bg-rose-50 text-rose-700 border-rose-200';
  let statusText = 'Needs Work';

  if (clamped >= 80) {
    strokeColor = '#10b981'; // emerald-500
    badgeBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    statusText = 'SEO Ready';
  } else if (clamped >= 55) {
    strokeColor = '#f59e0b'; // amber-500
    badgeBg = 'bg-amber-50 text-amber-700 border-amber-200';
    statusText = 'Getting Close';
  } else if (clamped === 0) {
    strokeColor = '#cbd5e1';
    badgeBg = 'bg-slate-100 text-slate-600 border-slate-200';
    statusText = 'Waiting for Input';
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold tracking-tight text-slate-900 leading-none">
            {clamped}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
            / 100
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{subtitle}</p>
        <h3 className="text-base font-bold text-slate-900 truncate">{title}</h3>
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border mt-1.5 ${badgeBg}`}
        >
          {statusText}
        </span>
      </div>
    </div>
  );
}
