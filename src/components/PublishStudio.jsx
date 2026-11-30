import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignLeft,
  CheckCircle2,
  Code2,
  Globe,
  GraduationCap,
  HelpCircle,
  Link2,
  Loader2,
  MessageCircle,
  RotateCcw,
  Share2,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  DESKTOP_META_MAX_PX,
  DESKTOP_TITLE_MAX_PX,
  MOBILE_TITLE_MAX_PX,
  analyzeTitleMeta,
  optimizePublishPackage,
  truncateToChars,
  truncateToPixels,
} from '../utils/seoEngine';
import { optimizeAllWithGemini } from '../utils/geminiClient';
import { fetchUrlMetadata, isValidHttpUrl, normalizeUrl } from '../utils/urlFetcher';
import CopyButton from './CopyButton';
import SeoScoreGauge from './SeoScoreGauge';

const QUICK_EXAMPLE = {
  url: 'https://crustandcrumb.com/sourdough-bakery-austin',
  title: 'Welcome to Crust & Crumb — Best Artisan Sourdough Bakery & Custom Birthday Cakes in Downtown Austin Texas',
  keyword: 'Sourdough Bakery Austin',
  rawDraft:
    "In today's fast-paced world, finding real crusty sourdough bread baked fresh every morning is a true game-changer for families. At Crust & Crumb in downtown Austin, we bake small-batch sourdough loaves, flaky butter croissants, and custom birthday cakes using organic stone-ground flour. Stop by before 9 AM for warm loaves straight from the oven, or pre-order custom celebration cakes online in under two minutes.",
};

function getDomain(url) {
  try {
    const u = new URL(normalizeUrl(url));
    return u.hostname.replace(/^www\./, '');
  } catch {
    return 'yoursite.com';
  }
}

function getBreadcrumb(url) {
  try {
    const u = new URL(normalizeUrl(url));
    const parts = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
    return parts.length ? `${u.hostname} › ${parts.join(' › ')}` : u.hostname;
  } catch {
    return 'yoursite.com › page';
  }
}

export default function PublishStudio({ geminiSettings, onOpenSettings }) {
  // 10-second input state (starts clean & empty!)
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [keyword, setKeyword] = useState('');
  const [rawDraft, setRawDraft] = useState('');

  // Live URL fetching state
  const [urlStatus, setUrlStatus] = useState({ state: 'idle', message: '' });
  const lastFetchedUrlRef = useRef('');

  // Result & Tabs state
  const [activeTab, setActiveTab] = useState('seo'); // 'seo' | 'share' | 'coach'
  const [hasGenerated, setHasGenerated] = useState(false);
  const [editedSeoTitle, setEditedSeoTitle] = useState('');
  const [editedMeta, setEditedMeta] = useState('');
  const [geminiOverride, setGeminiOverride] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [showDesktopPreview, setShowDesktopPreview] = useState(false);
  const [postStyle, setPostStyle] = useState('viral'); // 'viral' | 'tips' | 'story'
  const [variation, setVariation] = useState(0);
  const [editedPosts, setEditedPosts] = useState({ linkedIn: '', whatsApp: '', xThread: null });
  const [editingPlatform, setEditingPlatform] = useState(null); // 'linkedin' | 'whatsapp' | 'x' | null

  const hasGeminiKey = Boolean(geminiSettings.enabled && geminiSettings.apiKey);

  // Rule-based package computed from current inputs
  const basePackage = useMemo(() => {
    if (!title.trim() && !rawDraft.trim() && !url.trim()) return null;
    return optimizePublishPackage({
      title,
      rawDraft,
      keyword,
      url,
      postStyle,
      variation,
    });
  }, [title, rawDraft, keyword, url, postStyle, variation]);

  // Merge optional Gemini result + user tweaks to SEO Title/Meta
  const activeSeoTitle = editedSeoTitle || geminiOverride?.seoTitle || basePackage?.seoTitle || '';
  const activeMeta = editedMeta || geminiOverride?.metaDescription || basePackage?.metaDescription || '';

  const liveSnippetEval = useMemo(
    () =>
      analyzeTitleMeta({
        title: activeSeoTitle,
        meta: activeMeta,
        keyword,
        url,
      }),
    [activeSeoTitle, activeMeta, keyword, url]
  );

  // Clean preview truncations (Google Mobile, WhatsApp, optional Desktop)
  const mobileTitle = truncateToPixels(
    activeSeoTitle || title.trim() || 'Your Page Title',
    MOBILE_TITLE_MAX_PX,
    '18px Arial, sans-serif'
  );
  const mobileMeta = truncateToChars(
    activeMeta || rawDraft.trim() || 'Your clean 140–155 character summary appears here.',
    156
  );
  const desktopTitle = truncateToPixels(
    activeSeoTitle || title.trim() || 'Your Page Title',
    DESKTOP_TITLE_MAX_PX,
    '20px Arial, sans-serif'
  );
  const desktopMeta = truncateToPixels(
    activeMeta || rawDraft.trim() || 'Your clean 140–155 character summary appears here.',
    DESKTOP_META_MAX_PX,
    '14px Arial, sans-serif'
  );
  const waTitle = truncateToChars(activeSeoTitle || title.trim() || getDomain(url), 64);
  const waMeta = truncateToChars(
    activeMeta || rawDraft.trim() || 'Link preview description ready to share.',
    115
  );

  // Live URL fetch helper
  const runUrlFetch = async (candidateUrl, forceReplace = false) => {
    const clean = normalizeUrl(candidateUrl);
    if (!isValidHttpUrl(clean)) return null;
    if (!forceReplace && lastFetchedUrlRef.current === clean) return null;
    lastFetchedUrlRef.current = clean;

    setUrlStatus({ state: 'loading', message: 'Reading link preview...' });
    try {
      const meta = await fetchUrlMetadata(clean);
      setUrl(meta.url);
      if (meta.title) {
        setTitle((prev) => (forceReplace || !prev.trim() ? meta.title : prev));
      }
      if (meta.description) {
        setRawDraft((prev) => (forceReplace || !prev.trim() ? meta.description : prev));
      }
      if (meta.keyword) {
        setKeyword((prev) => (forceReplace || !prev.trim() ? meta.keyword : prev));
      }

      setEditedSeoTitle('');
      setEditedMeta('');
      setGeminiOverride(null);
      setHasGenerated(true);

      setUrlStatus({
        state: 'done',
        message:
          meta.source === 'live'
            ? 'Loaded live page title & description'
            : 'Extracted title from URL slug (site blocked live fetch)',
      });
      return meta;
    } catch {
      setUrlStatus({ state: 'error', message: 'Could not read URL — paste your title below' });
      return null;
    }
  };

  // Auto-fetch when user types/pastes a valid URL (debounced)
  useEffect(() => {
    if (!url.trim() || !isValidHttpUrl(url)) {
      return;
    }
    const timer = setTimeout(() => {
      runUrlFetch(url);
    }, 600);
    return () => clearTimeout(timer);
  }, [url]);

  const runGeminiOptimize = async ({
    nextStyle = postStyle,
    nextVariation = variation,
    t = title,
    d = rawDraft,
    kw = keyword,
    u = url,
  } = {}) => {
    if (!hasGeminiKey) return;
    setIsOptimizing(true);
    setAiNote('');
    try {
      const res = await optimizeAllWithGemini(geminiSettings.apiKey, {
        title: t,
        rawDraft: d,
        keyword: kw,
        url: u,
        postStyle: nextStyle,
        variation: nextVariation,
      });
      setGeminiOverride(res);
      setAiNote('✨ Written & scored by Google Gemini AI');
    } catch (err) {
      setGeminiOverride(null);
      setAiNote(`Gemini error (${err.message}) — showing instant browser engine.`);
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleOptimize = async (e) => {
    e?.preventDefault();
    if (!title.trim() && !rawDraft.trim() && !url.trim()) return;

    setEditedSeoTitle('');
    setEditedMeta('');
    setEditedPosts({ linkedIn: '', whatsApp: '', xThread: null });
    setEditingPlatform(null);
    setAiNote('');

    let nextTitle = title;
    let nextDraft = rawDraft;
    let nextKw = keyword;
    let nextUrl = url;

    // If URL hasn't been fetched yet, fetch first if valid
    if (url.trim() && isValidHttpUrl(url) && lastFetchedUrlRef.current !== normalizeUrl(url)) {
      const fetched = await runUrlFetch(url);
      if (fetched) {
        nextUrl = fetched.url || nextUrl;
        if (!nextTitle.trim() && fetched.title) nextTitle = fetched.title;
        if (!nextDraft.trim() && fetched.description) nextDraft = fetched.description;
        if (!nextKw.trim() && fetched.keyword) nextKw = fetched.keyword;
      }
    }

    if (hasGeminiKey) {
      await runGeminiOptimize({
        nextStyle: postStyle,
        nextVariation: variation,
        t: nextTitle,
        d: nextDraft,
        kw: nextKw,
        u: nextUrl,
      });
    } else {
      setGeminiOverride(null);
    }

    setHasGenerated(true);
  };

  const handleLoadExample = () => {
    lastFetchedUrlRef.current = QUICK_EXAMPLE.url;
    setUrl(QUICK_EXAMPLE.url);
    setTitle(QUICK_EXAMPLE.title);
    setKeyword(QUICK_EXAMPLE.keyword);
    setRawDraft(QUICK_EXAMPLE.rawDraft);
    setEditedSeoTitle('');
    setEditedMeta('');
    setGeminiOverride(null);
    setAiNote('');
    setUrlStatus({ state: 'done', message: 'Example loaded' });
    setHasGenerated(true);
  };

  const handleClear = () => {
    lastFetchedUrlRef.current = '';
    setUrl('');
    setTitle('');
    setKeyword('');
    setRawDraft('');
    setEditedSeoTitle('');
    setEditedMeta('');
    setGeminiOverride(null);
    setAiNote('');
    setUrlStatus({ state: 'idle', message: '' });
    setHasGenerated(false);
  };

  // Active outputs across the 3 tabs
  const faqs = geminiOverride?.faqs?.length ? geminiOverride.faqs : basePackage?.faqs || [];
  const headingsMarkdown =
    geminiOverride?.headingsMarkdown || basePackage?.formatted?.markdown || '';
  const headingsBlocks = useMemo(() => {
    if (!headingsMarkdown) return [];
    return headingsMarkdown
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        if (line.startsWith('### ')) return { type: 'h3', text: line.slice(4).trim() };
        if (line.startsWith('## ')) return { type: 'h2', text: line.slice(3).trim() };
        if (line.startsWith('# ')) return { type: 'h1', text: line.slice(2).trim() };
        return { type: 'p', text: line };
      });
  }, [headingsMarkdown]);

  const linkedInPost =
    editedPosts.linkedIn || geminiOverride?.linkedInPost || basePackage?.distributionPack?.linkedInPost || '';
  const linkedInFirstComment =
    geminiOverride?.linkedInFirstComment || basePackage?.distributionPack?.linkedInFirstComment || '';
  const whatsAppForward =
    editedPosts.whatsApp || geminiOverride?.whatsAppForward || basePackage?.distributionPack?.whatsAppForward || '';
  const xThread =
    editedPosts.xThread ||
    (geminiOverride?.xThread?.length ? geminiOverride.xThread : basePackage?.distributionPack?.xThread || []);

  // Split LinkedIn post into the 2-line hook (above "...see more") and rest
  const linkedInIdx = linkedInPost.indexOf('\n\n');
  const linkedInParts = !linkedInPost
    ? { hook: '', rest: '' }
    : linkedInIdx === -1
      ? { hook: linkedInPost, rest: '' }
      : {
          hook: linkedInPost.slice(0, linkedInIdx),
          rest: linkedInPost.slice(linkedInIdx + 2),
        };

  const activeHumanScore =
    typeof geminiOverride?.humanScore === 'number'
      ? Math.max(0, Math.min(100, Math.round(geminiOverride.humanScore)))
      : basePackage?.fluff?.humanScore || 85;

  const combinedScore = useMemo(() => {
    if (!basePackage) return 0;
    if (typeof geminiOverride?.seoScore === 'number') {
      return Math.min(
        100,
        Math.max(0, Math.round(geminiOverride.seoScore * 0.6 + liveSnippetEval.score * 0.4))
      );
    }
    const baseStructure = basePackage.formatted?.score || 60;
    return Math.min(
      100,
      Math.round(liveSnippetEval.score * 0.45 + baseStructure * 0.3 + activeHumanScore * 0.25)
    );
  }, [basePackage, geminiOverride, liveSnippetEval.score, activeHumanScore]);

  const htmlMetaTags = `<title>${activeSeoTitle}</title>\n<meta name="description" content="${activeMeta.replace(/"/g, '&quot;')}" />`;
  const faqsText = faqs.map((f, i) => `Q${i + 1}: ${f.q}\nA: ${f.a}`).join('\n\n');
  const domain = getDomain(url);
  const breadcrumb = getBreadcrumb(url);
  const hasAnyInput = Boolean(url.trim() || title.trim() || rawDraft.trim());

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Compact, Calm Top Intro */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Optimize & Share in 10 Seconds
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Fix cut-off Google & WhatsApp previews, structure your post, and get ready-to-share LinkedIn, WhatsApp & X copy.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadExample}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 transition-colors cursor-pointer"
          >
            Try 10-sec example
          </button>
          {hasAnyInput && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Simple 2-Column Workspace: Left = Input, Right = 3 Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 10-Second Input Box */}
        <form
          onSubmit={handleOptimize}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4 lg:sticky lg:top-20"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
              1. Paste Your Content
            </h2>
            <span className="text-xs text-slate-400">Takes ~10 sec</span>
          </div>

          {/* URL Field with Live Auto-Fetch */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="input-url" className="text-xs font-bold text-slate-700">
                Page URL
              </label>
              {urlStatus.state === 'loading' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {urlStatus.message}
                </span>
              )}
              {urlStatus.state === 'done' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                  <CheckCircle2 className="w-3 h-3" />
                  {urlStatus.message}
                </span>
              )}
              {urlStatus.state === 'error' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                  <AlertCircle className="w-3 h-3" />
                  {urlStatus.message}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="input-url"
                  type="text"
                  value={url}
                  onChange={(e) => {
                    const next = e.target.value;
                    setUrl(next);
                    if (!next.trim()) {
                      lastFetchedUrlRef.current = '';
                      setUrlStatus({ state: 'idle', message: '' });
                    }
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (isValidHttpUrl(pasted)) {
                      setTimeout(() => runUrlFetch(pasted, true), 60);
                    }
                  }}
                  placeholder="https://yoursite.com/your-article"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={() => runUrlFetch(url, true)}
                disabled={!isValidHttpUrl(url) || urlStatus.state === 'loading'}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                Fetch
              </button>
            </div>
          </div>

          {/* Page Title */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="input-title" className="text-xs font-bold text-slate-700">
                Page Title
              </label>
              <span className="text-[11px] text-slate-400">{title.trim().length} chars</span>
            </div>
            <input
              id="input-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setEditedSeoTitle('');
              }}
              placeholder="e.g., Fresh Sourdough Bakery & Custom Cakes in Austin"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Target Keyword */}
          <div>
            <label htmlFor="input-keyword" className="block text-xs font-bold text-slate-700 mb-1.5">
              Target Keyword <span className="font-normal text-slate-400">(what customers search)</span>
            </label>
            <input
              id="input-keyword"
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="e.g., sourdough bakery austin"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Raw Draft or 3-Line Pitch */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="input-draft" className="text-xs font-bold text-slate-700">
                Raw Draft or 3-Line Pitch
              </label>
              <span className="text-[11px] text-slate-400">
                {rawDraft.trim() ? rawDraft.trim().split(/\s+/).length : 0} words
              </span>
            </div>
            <textarea
              id="input-draft"
              rows={5}
              value={rawDraft}
              onChange={(e) => {
                setRawDraft(e.target.value);
                setEditedMeta('');
                setGeminiOverride(null);
              }}
              placeholder="Paste your blog post, product pitch, or a few rough sentences..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
            />
          </div>

          {/* One Clear Primary CTA */}
          <button
            type="submit"
            disabled={!hasAnyInput || isOptimizing}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isOptimizing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : hasGeminiKey ? (
              <Sparkles className="w-4 h-4" />
            ) : (
              <Wand2 className="w-4 h-4" />
            )}
            <span>
              {isOptimizing
                ? 'Writing with Gemini AI...'
                : hasGeminiKey
                  ? 'Optimize & Write with Gemini AI'
                  : 'Optimize & Prepare to Share'}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs">
            <span className="text-slate-600 truncate">
              {hasGeminiKey ? (
                <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                  <Sparkles className="w-3.5 h-3.5" />
                  Gemini AI Active (custom posts & scoring)
                </span>
              ) : (
                'Want AI-written posts & deeper scoring?'
              )}
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline shrink-0 cursor-pointer"
            >
              {hasGeminiKey ? 'Settings' : 'Add Google API Key'}
            </button>
          </div>

          {aiNote && (
            <p className="text-[11px] text-center text-indigo-700 font-medium">{aiNote}</p>
          )}
        </form>

        {/* RIGHT COLUMN: The 3 Exact Output Tabs */}
        <div className="lg:col-span-7 space-y-4">
          {/* Tab Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-1.5 shadow-xs grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('seo')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'seo'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0 hidden sm:inline" />
              <span>SEO & Share Fixer</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('share')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'share'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Share2 className="w-4 h-4 shrink-0 hidden sm:inline" />
              <span>Distribution Pack</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('coach')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'coach'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0 hidden sm:inline" />
              <span>Score & Coach</span>
              {hasGenerated && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                    activeTab === 'coach'
                      ? 'bg-white/20 text-white'
                      : combinedScore >= 80
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {combinedScore}
                </span>
              )}
            </button>
          </div>

          {/* Calm Empty State before first input/optimization */}
          {!hasGenerated && !hasAnyInput ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-8 sm:p-10 text-center space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-2">
                <h2 className="text-lg font-bold text-slate-900">Ready when you are</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Paste any URL or rough draft on the left, then click{' '}
                  <strong className="text-slate-800">Optimize & Prepare to Share</strong>. You’ll instantly get:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left max-w-xl mx-auto pt-2">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <p className="text-xs font-bold text-indigo-700">1. SEO & Share Fixer</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Cut-off-free Title & Meta + Google Mobile & WhatsApp previews + H1–H3 & FAQs.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <p className="text-xs font-bold text-indigo-700">2. Distribution Pack</p>
                  <p className="text-xs text-slate-600 mt-1">
                    LinkedIn hook + comment link, bold WhatsApp forward, and X mini-thread.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <p className="text-xs font-bold text-indigo-700">3. Score & AI Coach</p>
                  <p className="text-xs text-slate-600 mt-1">
                    0–100 rule-based score and plain-English reasons why each fix wins clicks.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* TAB 1: SEO & Share Fixer */}
              {activeTab === 'seo' && (
                <div className="space-y-5">
                  {/* Fixed Title & Meta Card */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        Fixed SEO Title & Meta Description
                      </h3>
                      <div className="flex items-center gap-2">
                        <CopyButton
                          text={`Title: ${activeSeoTitle}\nMeta: ${activeMeta}`}
                          label="Copy Title & Meta"
                          size="sm"
                        />
                        <CopyButton
                          text={htmlMetaTags}
                          label="Copy HTML"
                          variant="secondary"
                          size="sm"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-600">
                          SEO Title (Ideal: 50–60 chars)
                        </span>
                        <span
                          className={`text-xs font-bold ${
                            liveSnippetEval.titleCutDesktop ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {liveSnippetEval.titleChars} chars • {liveSnippetEval.titleDesktopPx}px{' '}
                          {liveSnippetEval.titleCutDesktop ? '(Cut off)' : '✓ Fits'}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={activeSeoTitle}
                        onChange={(e) => setEditedSeoTitle(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-medium rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-600">
                          Meta Description (Ideal: 140–155 chars)
                        </span>
                        <span
                          className={`text-xs font-bold ${
                            liveSnippetEval.metaCutDesktop ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {liveSnippetEval.metaChars} chars • {liveSnippetEval.metaDesktopPx}px{' '}
                          {liveSnippetEval.metaCutDesktop ? '(Cut off)' : '✓ Fits'}
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={activeMeta}
                        onChange={(e) => setEditedMeta(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                      />
                    </div>
                  </div>

                  {/* Live Google Mobile + WhatsApp Share Preview */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        Live Google Mobile & WhatsApp Preview
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowDesktopPreview((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        {showDesktopPreview ? 'Hide Desktop' : 'Show Desktop too'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Google Mobile Card */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                            <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                            Google Mobile
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              mobileTitle.truncated || mobileMeta.truncated
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {mobileTitle.truncated || mobileMeta.truncated ? 'Cut off' : 'Clean fit'}
                          </span>
                        </div>
                        <div className="bg-white rounded-lg p-3 border border-slate-100">
                          <div className="flex items-center gap-2 mb-1">
                            <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-bold">
                              {domain.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 leading-tight">
                              <p className="text-[11px] font-medium text-slate-800 truncate">{domain}</p>
                              <p className="text-[10px] text-slate-500 truncate">{breadcrumb}</p>
                            </div>
                          </div>
                          <p className="text-[16px] leading-snug text-[#1a0dab] break-words">
                            {mobileTitle.text}
                          </p>
                          <p className="mt-1 text-[12px] leading-snug text-[#4d5156] break-words">
                            {mobileMeta.text}
                          </p>
                        </div>
                      </div>

                      {/* WhatsApp Share Card */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                            WhatsApp Share
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Share-ready
                          </span>
                        </div>
                        <div className="bg-[#e7ffdb] rounded-lg p-2.5 border border-emerald-200/70">
                          <div className="bg-[#d9f7cb] rounded-md border-l-4 border-emerald-600 p-2">
                            <p className="text-[10px] font-semibold uppercase text-emerald-800 truncate">
                              {domain}
                            </p>
                            <p className="text-[13px] font-bold text-slate-900 leading-snug mt-0.5 break-words">
                              {waTitle.text}
                            </p>
                            <p className="text-[11px] text-slate-600 leading-snug mt-0.5 break-words">
                              {waMeta.text}
                            </p>
                          </div>
                          <p className="text-[11px] text-[#027eb5] underline mt-1.5 truncate">
                            {normalizeUrl(url) || 'https://yoursite.com'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {showDesktopPreview && (
                      <div className="rounded-xl border border-slate-200 p-4 bg-white">
                        <p className="text-xs font-bold text-slate-500 mb-2">Google Desktop Preview</p>
                        <p className="text-xs text-slate-600 truncate">{breadcrumb}</p>
                        <p className="text-[19px] text-[#1a0dab] leading-snug">{desktopTitle.text}</p>
                        <p className="text-[13px] text-[#4d5156] mt-0.5">{desktopMeta.text}</p>
                      </div>
                    )}
                  </div>

                  {/* Clean H1-H3 Headings + 3-4 FAQs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* H1-H3 Outline */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <AlignLeft className="w-4 h-4 text-violet-600" />
                          H1–H3 Headings
                        </span>
                        <CopyButton text={headingsMarkdown} label="Copy Markdown" variant="secondary" size="sm" />
                      </div>
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {headingsBlocks.length === 0 ? (
                          <p className="text-xs text-slate-400">Add a short draft to generate H1–H3 headings.</p>
                        ) : (
                          headingsBlocks
                            .filter((b) => b.type !== 'p')
                            .map((b, i) => (
                              <div key={i} className="flex items-start gap-2 text-xs">
                                <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 font-bold uppercase text-[10px] shrink-0">
                                  {b.type}
                                </span>
                                <span className="font-semibold text-slate-800 leading-snug">{b.text}</span>
                              </div>
                            ))
                        )}
                      </div>
                    </div>

                    {/* 3-5 FAQs */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <HelpCircle className="w-4 h-4 text-amber-600" />
                          Customer FAQs ({faqs.length})
                        </span>
                        <CopyButton text={faqsText} label="Copy FAQs" variant="secondary" size="sm" />
                      </div>
                      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                        {faqs.map((faq, i) => (
                          <div key={i} className="rounded-lg bg-slate-50 border border-slate-200/70 p-2.5">
                            <p className="text-xs font-bold text-slate-900">{faq.q}</p>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{faq.a}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: 1-Click Distribution Pack */}
              {activeTab === 'share' && (
                <div className="space-y-4">
                  {/* Post Style / Writing Angle Switcher */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-600">Writer Angle:</span>
                      <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                        {[
                          { id: 'viral', label: 'Viral Hook' },
                          { id: 'tips', label: 'Actionable Tips' },
                          { id: 'story', label: 'Creator Story' },
                        ].map((style) => (
                          <button
                            key={style.id}
                            type="button"
                            disabled={isOptimizing}
                            onClick={() => {
                              setPostStyle(style.id);
                              setEditedPosts({ linkedIn: '', whatsApp: '', xThread: null });
                              setEditingPlatform(null);
                              if (hasGeminiKey) {
                                runGeminiOptimize({ nextStyle: style.id, nextVariation: variation });
                              } else if (geminiOverride) {
                                setGeminiOverride(null);
                              }
                            }}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                              postStyle === style.id
                                ? 'bg-indigo-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {style.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!hasGeminiKey && (
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                          Use Google API Key
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isOptimizing}
                        onClick={() => {
                          const nextVar = variation + 1;
                          setVariation(nextVar);
                          setEditedPosts({ linkedIn: '', whatsApp: '', xThread: null });
                          setEditingPlatform(null);
                          if (hasGeminiKey) {
                            runGeminiOptimize({ nextStyle: postStyle, nextVariation: nextVar });
                          } else if (geminiOverride) {
                            setGeminiOverride(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isOptimizing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        <span>{isOptimizing ? 'Writing...' : 'Rewrite Angle'}</span>
                      </button>
                    </div>
                  </div>

                  {/* LinkedIn Post + First Comment */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#0A66C2] text-white flex items-center justify-center text-xs font-extrabold tracking-tight">
                          in
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">LinkedIn Post</h3>
                          <p className="text-xs text-slate-500">
                            2-line hook before “...see more” fold • Link moved to first comment
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPlatform((cur) => (cur === 'linkedin' ? null : 'linkedin'))
                        }
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                      >
                        {editingPlatform === 'linkedin' ? 'Done' : 'Edit'}
                      </button>
                    </div>

                    {editingPlatform === 'linkedin' ? (
                      <textarea
                        rows={9}
                        value={linkedInPost}
                        onChange={(e) =>
                          setEditedPosts((p) => ({ ...p, linkedIn: e.target.value }))
                        }
                        className="w-full px-3.5 py-3 text-sm rounded-xl border border-indigo-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                      />
                    ) : (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        <div className="font-semibold text-slate-900">{linkedInParts.hook}</div>
                        {linkedInParts.rest && (
                          <>
                            <div className="my-2.5 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                              <span className="flex-1 border-t border-dashed border-slate-300" />
                              <span>...see more fold</span>
                              <span className="flex-1 border-t border-dashed border-slate-300" />
                            </div>
                            <div>{linkedInParts.rest}</div>
                          </>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <CopyButton text={linkedInPost} label="Copy Text" size="sm" />
                    </div>

                    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                          First Comment (Paste right after posting)
                        </p>
                        <p className="text-xs text-slate-700 mt-0.5 break-all">{linkedInFirstComment}</p>
                      </div>
                      <CopyButton
                        text={linkedInFirstComment}
                        label="Copy Text"
                        variant="secondary"
                        size="sm"
                        className="shrink-0"
                      />
                    </div>
                  </div>

                  {/* WhatsApp Forward */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                          <MessageCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">WhatsApp Forward</h3>
                          <p className="text-xs text-slate-500">
                            Formatted with *bold* text for groups & status updates
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPlatform((cur) => (cur === 'whatsapp' ? null : 'whatsapp'))
                        }
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                      >
                        {editingPlatform === 'whatsapp' ? 'Done' : 'Edit'}
                      </button>
                    </div>

                    {editingPlatform === 'whatsapp' ? (
                      <textarea
                        rows={8}
                        value={whatsAppForward}
                        onChange={(e) =>
                          setEditedPosts((p) => ({ ...p, whatsApp: e.target.value }))
                        }
                        className="w-full px-3.5 py-3 text-sm rounded-xl border border-emerald-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                      />
                    ) : (
                      <div className="rounded-xl border border-emerald-200/80 bg-[#e7ffdb]/70 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {whatsAppForward}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <CopyButton text={whatsAppForward} label="Copy Text" size="sm" />
                    </div>
                  </div>

                  {/* X (Twitter) Mini-Thread */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-extrabold">
                          𝕏
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">X (Twitter) Mini-Thread</h3>
                          <p className="text-xs text-slate-500">
                            {xThread.length} punchy posts • Zero AI clichés
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingPlatform((cur) => (cur === 'x' ? null : 'x'))}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                      >
                        {editingPlatform === 'x' ? 'Done' : 'Edit'}
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {xThread.map((tweet, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                        >
                          {editingPlatform === 'x' ? (
                            <textarea
                              rows={3}
                              value={tweet}
                              onChange={(e) => {
                                const next = [...xThread];
                                next[idx] = e.target.value;
                                setEditedPosts((p) => ({ ...p, xThread: next }));
                              }}
                              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                            />
                          ) : (
                            <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                              {tweet}
                            </p>
                          )}
                          <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                            <span
                              className={`text-[11px] ${
                                tweet.length > 280 ? 'text-rose-600 font-bold' : 'text-slate-400'
                              }`}
                            >
                              {tweet.length}/280 chars
                            </span>
                            <CopyButton
                              text={tweet}
                              label="Copy Text"
                              variant="secondary"
                              size="sm"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end pt-1">
                      <CopyButton text={xThread.join('\n\n')} label="Copy Full Thread" size="sm" />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Rule-Based SEO Score + AI Coach */}
              {activeTab === 'coach' && basePackage && (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <SeoScoreGauge
                      score={combinedScore}
                      title="Publish & SEO Score"
                      subtitle={
                        typeof geminiOverride?.seoScore === 'number'
                          ? 'Gemini AI + Browser Rules'
                          : 'Rule-Based Browser Score'
                      }
                    />
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Human Tone
                        </p>
                        <p className="text-xl font-extrabold text-slate-900">
                          {activeHumanScore}/100
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          AI Clichés
                        </p>
                        <p className="text-xl font-extrabold text-slate-900">
                          {basePackage.fluff.matches.length}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <GraduationCap className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">AI SEO Coach</h3>
                          <p className="text-xs text-slate-500">
                            Plain-English guide to why each change improves your clicks and ranking
                          </p>
                        </div>
                      </div>
                      {!hasGeminiKey && (
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="text-xs font-bold text-indigo-600 hover:underline shrink-0 cursor-pointer"
                        >
                          + Deeper AI Score
                        </button>
                      )}
                    </div>

                    <ul className="space-y-3">
                      {liveSnippetEval.checks.map((item) => (
                        <li
                          key={item.id}
                          className={`rounded-xl border p-3.5 ${
                            item.status === 'pass'
                              ? 'bg-emerald-50/50 border-emerald-200/70'
                              : item.status === 'warn'
                                ? 'bg-amber-50/60 border-amber-200/70'
                                : 'bg-rose-50/60 border-rose-200/70'
                          }`}
                        >
                          <p className="text-xs font-bold text-slate-900">{item.label}</p>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.why}</p>
                        </li>
                      ))}

                      {(geminiOverride?.aiCoachFeedback?.length
                        ? geminiOverride.aiCoachFeedback.map((item, idx) => ({
                            id: `ai-${idx}`,
                            label: item.label,
                            why: item.why,
                            status: item.status || 'pass',
                          }))
                        : basePackage.coachBullets.slice(2)
                      ).map((item) => (
                        <li
                          key={item.id}
                          className={`rounded-xl border p-3.5 ${
                            item.status === 'warn'
                              ? 'bg-amber-50/50 border-amber-200/70'
                              : 'bg-indigo-50/40 border-indigo-200/70'
                          }`}
                        >
                          <p className="text-xs font-bold text-slate-900">{item.label}</p>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.why}</p>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5" />
                      {typeof geminiOverride?.seoScore === 'number'
                        ? 'Scored by Google Gemini + pixel rules'
                        : '100% transparent browser rules'}
                    </span>
                    <CopyButton
                      text={`QuickSEO Score: ${combinedScore}/100\nSEO Title: ${activeSeoTitle}\nMeta: ${activeMeta}`}
                      label="Copy Summary"
                      variant="secondary"
                      size="sm"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
