import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Globe,
  MessageCircle,
  RotateCcw,
  Scissors,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  DESKTOP_META_MAX_PX,
  DESKTOP_TITLE_MAX_PX,
  MOBILE_TITLE_MAX_PX,
  analyzeTitleMeta,
  autoFixTitleMeta,
  truncateToChars,
  truncateToPixels,
} from '../../utils/seoEngine';
import { enhanceTitleMetaWithGemini } from '../../utils/geminiClient';
import CopyButton from '../CopyButton';
import SeoCoachPanel from '../SeoCoachPanel';

const SAMPLE_DATA = {
  keyword: 'Sourdough Bakery Austin',
  url: 'https://crustandcrumb.com/sourdough-bakery-austin',
  title:
    'Welcome to Crust & Crumb — Best Artisan Sourdough Bakery & Custom Birthday Cakes in Downtown Austin Texas',
  meta:
    'Visit Crust & Crumb in downtown Austin, Texas for fresh crusty sourdough loaves baked every morning, handmade croissants, seasonal pastries, and custom celebration cakes for birthdays and weddings.',
};

function getDomainFromUrl(url) {
  try {
    const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const u = new URL(withProto);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return 'yoursite.com';
  }
}

function getBreadcrumbFromUrl(url) {
  try {
    const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const u = new URL(withProto);
    const path = u.pathname.replace(/\/+$/, '');
    return `${u.hostname}${path ? ' › ' + path.slice(1).split('/').join(' › ') : ''}`;
  } catch {
    return url || 'https://yoursite.com/page';
  }
}

export default function TitleMetaFixer({ geminiSettings, onOpenSettings }) {
  const [title, setTitle] = useState(SAMPLE_DATA.title);
  const [meta, setMeta] = useState(SAMPLE_DATA.meta);
  const [keyword, setKeyword] = useState(SAMPLE_DATA.keyword);
  const [url, setUrl] = useState(SAMPLE_DATA.url);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [justFixed, setJustFixed] = useState(false);

  const analysis = useMemo(
    () => analyzeTitleMeta({ title, meta, keyword, url }),
    [title, meta, keyword, url]
  );

  // Authentic preview truncations
  const desktopTitlePreview = truncateToPixels(title.trim() || 'Your Page Title Appears Here', DESKTOP_TITLE_MAX_PX, '20px Arial, sans-serif');
  const desktopMetaPreview = truncateToPixels(
    meta.trim() || 'Add a concise 140–155 character meta description so searchers know why they should click your link.',
    DESKTOP_META_MAX_PX,
    '14px Arial, sans-serif'
  );

  const mobileTitlePreview = truncateToPixels(title.trim() || 'Your Page Title Appears Here', MOBILE_TITLE_MAX_PX, '18px Arial, sans-serif');
  const mobileMetaPreview = truncateToChars(
    meta.trim() || 'Add a concise meta description so mobile readers see your offer clearly.',
    125
  );

  const whatsappTitlePreview = truncateToChars(title.trim() || url.trim() || 'Untitled Link', 64);
  const whatsappMetaPreview = truncateToChars(
    meta.trim() || 'No meta description set—WhatsApp may show a blank or messy snippet.',
    115
  );

  const handleAutoFix = () => {
    const fixed = autoFixTitleMeta({ title, meta, keyword });
    setTitle(fixed.title);
    setMeta(fixed.meta);
    setAiError('');
    setJustFixed(true);
    setTimeout(() => setJustFixed(false), 2000);
  };

  const handleAiRewrite = async () => {
    if (!geminiSettings.enabled || !geminiSettings.apiKey) {
      onOpenSettings();
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const res = await enhanceTitleMetaWithGemini(geminiSettings.apiKey, {
        title,
        meta,
        keyword,
      });
      if (res?.title) setTitle(res.title);
      if (res?.meta) setMeta(res.meta);
      setJustFixed(true);
      setTimeout(() => setJustFixed(false), 2000);
    } catch (err) {
      // Fallback to rule-based auto-fix if Gemini fails
      const fixed = autoFixTitleMeta({ title, meta, keyword });
      setTitle(fixed.title);
      setMeta(fixed.meta);
      setAiError(`Gemini error (${err.message}). Applied smart rule-based fix instead.`);
    } finally {
      setAiLoading(false);
    }
  };

  const htmlOutput = `<title>${title.trim()}</title>\n<meta name="description" content="${meta.trim().replace(/"/g, '&quot;')}" />`;
  const plainOutput = `Page Title (${analysis.titleChars} chars):\n${title.trim()}\n\nMeta Description (${analysis.metaChars} chars):\n${meta.trim()}`;

  // Bar widths & colors
  const titlePct = Math.min(100, Math.round((analysis.titleDesktopPx / DESKTOP_TITLE_MAX_PX) * 100));
  const metaPct = Math.min(100, Math.round((analysis.metaDesktopPx / DESKTOP_META_MAX_PX) * 100));

  const titleBarColor = analysis.titleCutDesktop
    ? 'bg-rose-500'
    : analysis.titleChars >= 45
      ? 'bg-emerald-500'
      : 'bg-amber-400';

  const metaBarColor = analysis.metaCutDesktop
    ? 'bg-rose-500'
    : analysis.metaChars >= 120
      ? 'bg-emerald-500'
      : 'bg-amber-400';

  const domain = getDomainFromUrl(url);
  const breadcrumb = getBreadcrumbFromUrl(url);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Tool Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Scissors className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Cut-Off Title & Meta Fixer
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-700">
                Hero Tool
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              See exact cut-offs on Google Mobile, Desktop, and WhatsApp—then fix them in 1 click.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setTitle(SAMPLE_DATA.title);
              setMeta(SAMPLE_DATA.meta);
              setKeyword(SAMPLE_DATA.keyword);
              setUrl(SAMPLE_DATA.url);
              setAiError('');
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            Load Sample
          </button>
          <button
            type="button"
            onClick={() => {
              setTitle('');
              setMeta('');
              setKeyword('');
              setUrl('');
              setAiError('');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center Column: Inputs + Previews */}
        <div className="lg:col-span-8 space-y-6">
          {/* Input Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Target Keyword
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="e.g., Sourdough Bakery Austin"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Page URL
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://yoursite.com/your-page"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Title Input + Pixel Bar */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Page Title <span className="font-normal text-slate-400 normal-case">(Ideal: 50–60 chars)</span>
                </label>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className={analysis.titleCutDesktop ? 'text-rose-600' : 'text-slate-600'}>
                    {analysis.titleChars} chars • {analysis.titleDesktopPx}/{DESKTOP_TITLE_MAX_PX}px
                  </span>
                  {analysis.titleCutDesktop && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                      <AlertCircle className="w-3 h-3" />
                      Will Cut Off!
                    </span>
                  )}
                </div>
              </div>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Write a clear title with your main keyword..."
                className={`w-full px-3.5 py-2.5 text-sm rounded-xl border focus:outline-none focus:ring-2 transition-colors ${
                  analysis.titleCutDesktop
                    ? 'border-rose-300 focus:ring-rose-500 bg-rose-50/20'
                    : 'border-slate-300 focus:ring-indigo-500'
                }`}
              />

              <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${titleBarColor}`}
                  style={{ width: `${titlePct}%` }}
                />
              </div>
            </div>

            {/* Meta Description Input + Pixel Bar */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Meta Description{' '}
                  <span className="font-normal text-slate-400 normal-case">(Ideal: 140–155 chars)</span>
                </label>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className={analysis.metaCutDesktop ? 'text-rose-600' : 'text-slate-600'}>
                    {analysis.metaChars} chars • {analysis.metaDesktopPx}/{DESKTOP_META_MAX_PX}px
                  </span>
                  {analysis.metaCutDesktop && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                      <AlertCircle className="w-3 h-3" />
                      Truncated!
                    </span>
                  )}
                </div>
              </div>

              <textarea
                rows={3}
                value={meta}
                onChange={(e) => setMeta(e.target.value)}
                placeholder="Summarize what visitors get on this page and include a friendly next step..."
                className={`w-full px-3.5 py-2.5 text-sm rounded-xl border focus:outline-none focus:ring-2 transition-colors resize-none ${
                  analysis.metaCutDesktop
                    ? 'border-rose-300 focus:ring-rose-500 bg-rose-50/20'
                    : 'border-slate-300 focus:ring-indigo-500'
                }`}
              />

              <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${metaBarColor}`}
                  style={{ width: `${metaPct}%` }}
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleAutoFix}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs transition-all cursor-pointer"
                >
                  {justFixed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <Wand2 className="w-4 h-4" />
                  )}
                  <span>{justFixed ? 'Optimized!' : '1-Click Auto-Fix'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAiRewrite}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {aiLoading
                      ? 'Rewriting...'
                      : geminiSettings.enabled && geminiSettings.apiKey
                        ? 'AI Rewrite (Gemini)'
                        : 'Unlock Gemini Rewrite'}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton text={plainOutput} label="Copy Result" variant="secondary" size="sm" />
                <CopyButton
                  text={htmlOutput}
                  label="Copy HTML Tags"
                  variant="secondary"
                  size="sm"
                  className="font-mono"
                />
              </div>
            </div>

            {aiError && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {aiError}
              </p>
            )}
          </div>

          {/* Live Side-by-Side Previews */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-600">
                Live Search & Share Previews
              </h2>
              <span className="text-xs text-slate-500">Updates as you type</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Google Mobile Preview */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                    Google Mobile
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      mobileTitlePreview.truncated || mobileMetaPreview.truncated
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {mobileTitlePreview.truncated || mobileMetaPreview.truncated ? 'Cut off' : 'Clean fit'}
                  </span>
                </div>

                <div className="max-w-[340px] bg-white rounded-xl p-3 border border-slate-100 shadow-2xs">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-bold">
                      {domain.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <p className="text-[11px] font-medium text-slate-800 truncate">{domain}</p>
                      <p className="text-[10px] text-slate-500 truncate">{breadcrumb}</p>
                    </div>
                  </div>
                  <p className="text-[17px] leading-snug text-[#1a0dab] font-normal break-words">
                    {mobileTitlePreview.text}
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-[#4d5156] break-words">
                    {mobileMetaPreview.text}
                  </p>
                </div>
              </div>

              {/* WhatsApp Share Preview */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    WhatsApp Share
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      !title.trim() || !meta.trim() || whatsappTitlePreview.truncated
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {!title.trim() || !meta.trim()
                      ? 'Looks broken'
                      : whatsappTitlePreview.truncated
                        ? 'Title cut off'
                        : 'Share-ready'}
                  </span>
                </div>

                <div className="bg-[#e7ffdb] rounded-xl p-2.5 border border-emerald-200/70 max-w-[340px]">
                  <div className="bg-[#d9f7cb] rounded-lg overflow-hidden border-l-4 border-emerald-600 p-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800 truncate">
                      {domain}
                    </p>
                    <p className="text-[13px] font-bold text-slate-900 leading-snug mt-0.5 break-words">
                      {whatsappTitlePreview.text}
                    </p>
                    <p className="text-[12px] text-slate-600 leading-snug mt-1 break-words">
                      {whatsappMetaPreview.text}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#027eb5] underline mt-1.5 truncate">
                    {url.trim() || 'https://yoursite.com'}
                  </p>
                </div>
              </div>
            </div>

            {/* Google Desktop Preview (Full Width) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Globe className="w-3.5 h-3.5 text-blue-600" />
                  Google Desktop Search Preview
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    desktopTitlePreview.truncated || desktopMetaPreview.truncated
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {desktopTitlePreview.truncated || desktopMetaPreview.truncated ? 'Truncated with "..."' : 'No cut-off'}
                </span>
              </div>

              <div className="max-w-[600px]">
                <div className="flex items-center gap-2.5 mb-1">
                  <div className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700">
                    {domain.charAt(0).toUpperCase()}
                  </div>
                  <div className="leading-tight min-w-0">
                    <p className="text-xs font-medium text-slate-800">{domain}</p>
                    <p className="text-[11px] text-slate-500 truncate">{breadcrumb}</p>
                  </div>
                </div>
                <h3 className="text-[20px] leading-[1.3] font-normal text-[#1a0dab] hover:underline cursor-pointer break-words">
                  {desktopTitlePreview.text}
                </h3>
                <p className="mt-1 text-[14px] leading-[1.55] text-[#4d5156] break-words">
                  {desktopMetaPreview.text}
                </p>
              </div>
            </div>

            {/* Ready-to-paste HTML snippet preview */}
            <div className="bg-slate-900 rounded-2xl p-4 text-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Code2 className="w-3.5 h-3.5 text-indigo-400" />
                  Ready-to-Paste HTML Meta Tags
                </span>
                <CopyButton text={htmlOutput} label="Copy HTML" variant="secondary" size="sm" />
              </div>
              <pre className="text-xs font-mono text-indigo-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {htmlOutput}
              </pre>
            </div>
          </div>
        </div>

        {/* Right Column: Live SEO Score + Embedded SEO Coach */}
        <div className="lg:col-span-4 lg:sticky lg:top-22">
          <SeoCoachPanel
            score={analysis.score}
            scoreTitle="Title & Meta Score"
            scoreSubtitle="Real-Time Rules"
            checks={analysis.checks}
            extraMetric={{
              label: 'Title Width',
              value: `${analysis.titleDesktopPx}px`,
              hint: `Max ${DESKTOP_TITLE_MAX_PX}px`,
            }}
          />
        </div>
      </div>
    </section>
  );
}
