import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Globe,
  GraduationCap,
  HelpCircle,
  Link2,
  Loader2,
  MessageCircle,
  MessageSquareQuote,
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
  // Primary 2 inputs
  const [url, setUrl] = useState('');
  const [rawDraft, setRawDraft] = useState('');

  // Collapsed "Optional details" inputs
  const [showOptional, setShowOptional] = useState(false);
  const [title, setTitle] = useState('');
  const [keyword, setKeyword] = useState('');

  // Grounded context captured from URL fetch (kept in state for single-call Gemini grounding)
  const [fetchedPageContext, setFetchedPageContext] = useState('');
  const [fetchedMetaDesc, setFetchedMetaDesc] = useState('');
  const [urlStatus, setUrlStatus] = useState({ state: 'idle', message: '' });
  const lastFetchedUrlRef = useRef('');
  const inFlightFetchRef = useRef(null);
  const fetchSeqRef = useRef(0);
  const manualEditsRef = useRef({ title: false, keyword: false, draft: false });

  // Complete upfront optimization state (all tabs + all 3 angles stored at once)
  const [activeTab, setActiveTab] = useState('seo'); // 'seo' | 'share' | 'coach'
  const [hasGenerated, setHasGenerated] = useState(false);
  const [geminiResult, setGeminiResult] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [aiNote, setAiNote] = useState('');

  // Instant UI controls & edits (zero API calls on switch!)
  const [postStyle, setPostStyle] = useState('viral'); // 'viral' | 'tips' | 'story'
  const [showDesktopPreview, setShowDesktopPreview] = useState(false);
  const [editedSeoTitle, setEditedSeoTitle] = useState('');
  const [editedMeta, setEditedMeta] = useState('');
  const [editedDirectAnswer, setEditedDirectAnswer] = useState('');
  const [editedPosts, setEditedPosts] = useState({});
  const [editingPlatform, setEditingPlatform] = useState(null);

  const hasGeminiKey = Boolean(geminiSettings.enabled && geminiSettings.apiKey);

  // Instant browser-side package (also computes all 3 angles upfront using fetched page context)
  const basePackage = useMemo(() => {
    if (!title.trim() && !rawDraft.trim() && !url.trim()) return null;
    return optimizePublishPackage({
      title,
      rawDraft,
      keyword,
      url,
      pageContext: fetchedPageContext,
      existingMeta: fetchedMetaDesc,
      postStyle,
    });
  }, [title, rawDraft, keyword, url, fetchedPageContext, fetchedMetaDesc, postStyle]);

  // Active values (Gemini result takes priority when present, else browser engine)
  const activeSeoTitle = editedSeoTitle || geminiResult?.seoTitle || basePackage?.seoTitle || '';
  const activeMeta = editedMeta || geminiResult?.metaDescription || basePackage?.metaDescription || '';
  const activeDirectAnswer =
    editedDirectAnswer || geminiResult?.directAnswer || basePackage?.directAnswer || '';
  const effectiveKeyword = keyword.trim() || basePackage?.inferredKeyword || '';

  const liveSnippetEval = useMemo(
    () =>
      analyzeTitleMeta({
        title: activeSeoTitle,
        meta: activeMeta,
        keyword: effectiveKeyword,
        url,
      }),
    [activeSeoTitle, activeMeta, effectiveKeyword, url]
  );

  // Previews
  const mobileTitle = truncateToPixels(
    activeSeoTitle || title.trim() || 'Your Page Title',
    MOBILE_TITLE_MAX_PX,
    '18px Arial, sans-serif'
  );
  const mobileMeta = truncateToChars(
    activeMeta || fetchedMetaDesc || rawDraft.trim() || 'Your concise search description appears here.',
    156
  );
  const desktopTitle = truncateToPixels(
    activeSeoTitle || title.trim() || 'Your Page Title',
    DESKTOP_TITLE_MAX_PX,
    '20px Arial, sans-serif'
  );
  const desktopMeta = truncateToPixels(
    activeMeta || fetchedMetaDesc || rawDraft.trim() || 'Your concise search description appears here.',
    DESKTOP_META_MAX_PX,
    '14px Arial, sans-serif'
  );
  const waTitle = truncateToChars(activeSeoTitle || title.trim() || getDomain(url), 64);
  const waMeta = truncateToChars(
    activeMeta || fetchedMetaDesc || rawDraft.trim() || 'Link preview description ready to share.',
    115
  );

  // Clear outputs/fields when changing from an old website URL to a new website URL
  const resetForIncomingUrl = (keepManualDraftFirstTime = false) => {
    setGeminiResult(null);
    setHasGenerated(false);
    setAiNote('');
    setEditedSeoTitle('');
    setEditedMeta('');
    setEditedDirectAnswer('');
    setEditedPosts({});
    setEditingPlatform(null);
    setFetchedPageContext('');
    setFetchedMetaDesc('');
    setTitle('');
    setKeyword('');
    if (!keepManualDraftFirstTime) {
      setRawDraft('');
      manualEditsRef.current.draft = false;
    }
    manualEditsRef.current.title = false;
    manualEditsRef.current.keyword = false;
  };

  // Live URL fetch helper
  const runUrlFetch = (candidateUrl, forceReplace = false) => {
    const clean = normalizeUrl(candidateUrl);
    if (!isValidHttpUrl(clean)) return Promise.resolve(null);
    if (!forceReplace && inFlightFetchRef.current?.url === clean) {
      return inFlightFetchRef.current.promise;
    }
    if (!forceReplace && lastFetchedUrlRef.current === clean) return Promise.resolve(null);

    const prevFetchedUrl = lastFetchedUrlRef.current;
    const isSwitchingSites = Boolean(prevFetchedUrl && prevFetchedUrl !== clean);
    const keepUserTypedDraftOnly =
      !prevFetchedUrl && !forceReplace && manualEditsRef.current.draft && Boolean(rawDraft.trim());

    if (isSwitchingSites || forceReplace) {
      resetForIncomingUrl(!forceReplace && keepUserTypedDraftOnly);
    }

    lastFetchedUrlRef.current = clean;
    const seq = ++fetchSeqRef.current;

    const promise = (async () => {
      setUrlStatus({ state: 'loading', message: 'Reading page content...' });
      try {
        const meta = await fetchUrlMetadata(clean);
        if (fetchSeqRef.current !== seq) return null;

        setUrl(meta.url);
        lastFetchedUrlRef.current = normalizeUrl(meta.url);

        if (forceReplace || isSwitchingSites || !manualEditsRef.current.title) {
          setTitle(meta.title || '');
        }
        const fullDraft = (meta.rawDraft || meta.description || '').trim();
        if (fullDraft && (forceReplace || !keepUserTypedDraftOnly)) {
          setRawDraft(fullDraft);
          manualEditsRef.current.draft = false;
        }
        if (forceReplace || isSwitchingSites || !manualEditsRef.current.keyword) {
          setKeyword(meta.keyword || '');
        }
        setFetchedMetaDesc(meta.description || '');
        setFetchedPageContext(meta.pageContext || '');
        const wordCount = fullDraft ? fullDraft.split(/\s+/).filter(Boolean).length : 0;
        setUrlStatus({
          state: 'done',
          message:
            meta.source === 'live'
              ? wordCount >= 35
                ? `Loaded page info (${wordCount} words)`
                : 'Loaded page details'
              : wordCount >= 35
                ? `Loaded public info (${wordCount} words)`
                : 'Ready from URL structure',
        });
        return meta;
      } catch {
        if (fetchSeqRef.current !== seq) return null;
        setUrlStatus({ state: 'error', message: 'Could not read URL — add notes below' });
        return null;
      } finally {
        if (inFlightFetchRef.current?.seq === seq) {
          inFlightFetchRef.current = null;
        }
      }
    })();

    inFlightFetchRef.current = { url: clean, seq, promise };
    return promise;
  };

  const runUrlFetchRef = useRef(runUrlFetch);
  useEffect(() => {
    runUrlFetchRef.current = runUrlFetch;
  });

  // Auto-fetch on URL entry (debounced)
  useEffect(() => {
    if (!url.trim() || !isValidHttpUrl(url)) {
      return;
    }
    const timer = setTimeout(() => {
      runUrlFetchRef.current?.(url);
    }, 500);
    return () => clearTimeout(timer);
  }, [url]);

  // ONE single API call generates ALL tabs & ALL 3 writer angles upfront
  const runOptimizeAll = async (e) => {
    e?.preventDefault();
    if (!url.trim() && !rawDraft.trim() && !title.trim()) return;

    setEditedSeoTitle('');
    setEditedMeta('');
    setEditedDirectAnswer('');
    setEditedPosts({});
    setEditingPlatform(null);
    setAiNote('');

    let nextUrl = url;
    let nextTitle = title;
    let nextDraft = rawDraft;
    let nextKw = keyword;
    let nextContext = fetchedPageContext;

    const cleanUrlInput = normalizeUrl(url);
    if (url.trim() && isValidHttpUrl(url)) {
      let fetched = null;
      if (inFlightFetchRef.current?.url === cleanUrlInput) {
        fetched = await inFlightFetchRef.current.promise;
      } else if (lastFetchedUrlRef.current !== cleanUrlInput) {
        fetched = await runUrlFetch(url);
      }
      if (fetched) {
        nextUrl = fetched.url || nextUrl;
        nextTitle = fetched.title || nextTitle;
        const fetchedFullDraft = (fetched.rawDraft || fetched.description || '').trim();
        if (fetchedFullDraft && (!manualEditsRef.current.draft || !nextDraft.trim())) {
          nextDraft = fetchedFullDraft;
        }
        nextKw = fetched.keyword || nextKw;
        nextContext = fetched.pageContext || nextContext;
      }
    }

    setHasGenerated(true);

    if (hasGeminiKey) {
      setIsOptimizing(true);
      try {
        const res = await optimizeAllWithGemini(geminiSettings.apiKey, {
          url: nextUrl,
          title: nextTitle,
          keyword: nextKw,
          rawDraft: nextDraft,
          pageContext: nextContext,
        });
        setGeminiResult(res);
      } catch (err) {
        setGeminiResult(null);
        setAiNote(`Gemini unavailable (${err.message}) — showing instant browser results.`);
      } finally {
        setIsOptimizing(false);
      }
    } else {
      setGeminiResult(null);
    }
  };

  const handleClear = () => {
    lastFetchedUrlRef.current = '';
    inFlightFetchRef.current = null;
    fetchSeqRef.current += 1;
    manualEditsRef.current = { title: false, keyword: false, draft: false };
    setUrl('');
    setRawDraft('');
    setTitle('');
    setKeyword('');
    setFetchedPageContext('');
    setFetchedMetaDesc('');
    setUrlStatus({ state: 'idle', message: '' });
    setGeminiResult(null);
    setHasGenerated(false);
    setAiNote('');
    setEditedSeoTitle('');
    setEditedMeta('');
    setEditedDirectAnswer('');
    setEditedPosts({});
    setEditingPlatform(null);
  };

  // Active tab data (100% instant read from cached state)
  const faqs = geminiResult?.faqs?.length ? geminiResult.faqs : basePackage?.faqs || [];
  const headingsMarkdown =
    geminiResult?.headingsMarkdown || basePackage?.formatted?.markdown || '';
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

  // Active angle from pre-generated cache (instant switch, zero waiting!)
  const activeAnglePack =
    geminiResult?.distributionAngles?.[postStyle] ||
    basePackage?.distributionAngles?.[postStyle] ||
    basePackage?.distributionPack ||
    {};

  const angleEdits = editedPosts[postStyle] || {};
  const linkedInPost = angleEdits.linkedIn ?? activeAnglePack.linkedInPost ?? '';
  const linkedInFirstComment = activeAnglePack.linkedInFirstComment || '';
  const whatsAppForward = angleEdits.whatsApp ?? activeAnglePack.whatsAppForward ?? '';
  const xThread = angleEdits.xThread ?? activeAnglePack.xThread ?? [];

  const linkedInIdx = linkedInPost.indexOf('\n\n');
  const linkedInParts = !linkedInPost
    ? { hook: '', rest: '' }
    : linkedInIdx === -1
      ? { hook: linkedInPost, rest: '' }
      : {
          hook: linkedInPost.slice(0, linkedInIdx),
          rest: linkedInPost.slice(linkedInIdx + 2),
        };

  // Fixed deterministic audit anchored to actual site/draft inputs (never fluctuates on Regenerate)
  const websiteAudit = basePackage?.websiteAudit || null;
  const activeHumanScore = websiteAudit?.humanScore ?? basePackage?.fluff?.humanScore ?? 85;
  const combinedScore = websiteAudit?.score ?? 0;
  const optimizedScore = websiteAudit?.optimizedScore ?? combinedScore;
  const auditChecks = websiteAudit?.checks || [];
  const auditSummaryText = [
    `QuickSEO Audit Score: ${combinedScore}/100 (With QuickSEO Fixes: ${optimizedScore}/100 | Human Tone: ${activeHumanScore}/100)`,
    ...auditChecks.map(
      (c) => `- ${c.category} (${c.points}/${c.maxPoints}): ${c.label}\n  Fix: ${c.howToFix}`
    ),
    `Suggested Title: ${activeSeoTitle}`,
    `Suggested Meta: ${activeMeta}`,
  ].join('\n');

  const htmlMetaTags = `<title>${activeSeoTitle}</title>\n<meta name="description" content="${activeMeta.replace(/"/g, '&quot;')}" />`;
  const faqsText = faqs.map((f, i) => `Q${i + 1}: ${f.q}\nA: ${f.a}`).join('\n\n');
  const domain = getDomain(url);
  const breadcrumb = getBreadcrumb(url);
  const hasAnyInput = Boolean(url.trim() || rawDraft.trim() || title.trim());

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Optimize & Share in One Click
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Paste a link or draft to get clean search snippets, direct answers, and ready-to-post social copy.
          </p>
        </div>

        {hasAnyInput && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Ultra-Simple 2-Input Panel */}
        <form
          onSubmit={runOptimizeAll}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4 lg:sticky lg:top-20"
        >
          {/* 1. Page URL */}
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
                      inFlightFetchRef.current = null;
                      fetchSeqRef.current += 1;
                      resetForIncomingUrl(false);
                      setUrlStatus({ state: 'idle', message: '' });
                    } else if (
                      lastFetchedUrlRef.current &&
                      normalizeUrl(next) !== lastFetchedUrlRef.current
                    ) {
                      lastFetchedUrlRef.current = '';
                      inFlightFetchRef.current = null;
                      fetchSeqRef.current += 1;
                      resetForIncomingUrl(false);
                      setUrlStatus({ state: 'idle', message: '' });
                    }
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text').trim();
                    if (isValidHttpUrl(pasted)) {
                      setTimeout(() => runUrlFetch(pasted, true), 40);
                    }
                  }}
                  placeholder="https://yoursite.com/page"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={() => runUrlFetch(url, true)}
                disabled={!isValidHttpUrl(url) || urlStatus.state === 'loading'}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                Fetch
              </button>
            </div>
          </div>

          {/* 2. Raw Draft (Auto-filled from website info or manual notes) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="input-draft" className="text-xs font-bold text-slate-700">
                Raw Draft <span className="font-normal text-slate-400">(auto-filled from site or edit notes)</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {rawDraft.trim() ? rawDraft.trim().split(/\s+/).length : 0} words
              </span>
            </div>
            <textarea
              id="input-draft"
              rows={7}
              value={rawDraft}
              onChange={(e) => {
                manualEditsRef.current.draft = Boolean(e.target.value.trim());
                setRawDraft(e.target.value);
              }}
              placeholder="Website details will load here automatically when you fetch a URL, or paste your own notes..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
            />
          </div>

          {/* Collapsed Optional Details (Title & Keyword) */}
          <div className="border border-slate-200/80 rounded-xl bg-slate-50/50">
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <span>Optional details (Page Title & Target Keyword)</span>
              {showOptional ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showOptional && (
              <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-slate-200/70">
                <div>
                  <label htmlFor="input-title" className="block text-xs font-bold text-slate-600 mb-1">
                    Page Title
                  </label>
                  <input
                    id="input-title"
                    type="text"
                    value={title}
                    onChange={(e) => {
                      manualEditsRef.current.title = Boolean(e.target.value.trim());
                      setTitle(e.target.value);
                    }}
                    placeholder="Auto-extracted from URL or draft if blank"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label htmlFor="input-keyword" className="block text-xs font-bold text-slate-600 mb-1">
                    Target Keyword
                  </label>
                  <input
                    id="input-keyword"
                    type="text"
                    value={keyword}
                    onChange={(e) => {
                      manualEditsRef.current.keyword = Boolean(e.target.value.trim());
                      setKeyword(e.target.value);
                    }}
                    placeholder="Auto-detected if left blank"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Single Primary Optimize Button */}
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
              {isOptimizing ? 'Generating all tabs...' : 'Optimize'}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs">
            <span className="text-slate-600 truncate">
              {hasGeminiKey ? (
                <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                  <Sparkles className="w-3.5 h-3.5" />
                  Gemini AI connected
                </span>
              ) : (
                'Using instant browser mode'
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
            <p className="text-[11px] text-center text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
              {aiNote}
            </p>
          )}
        </form>

        {/* RIGHT COLUMN: Minimal, Copy-First 3-Tab Outputs */}
        <div className="lg:col-span-7 space-y-4">
          {/* Tab Bar + Explicit Regenerate Button */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 bg-white rounded-2xl border border-slate-200/90 p-1.5 shadow-xs grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('seo')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'seo'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-4 h-4 shrink-0 hidden sm:inline" />
                <span>SEO & Share</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('share')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'share'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Share2 className="w-4 h-4 shrink-0 hidden sm:inline" />
                <span>Social Posts</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('coach')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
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

            {hasGenerated && (
              <button
                type="button"
                onClick={runOptimizeAll}
                disabled={isOptimizing}
                className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-2xl text-xs font-bold text-indigo-700 bg-white border border-slate-200/90 hover:bg-indigo-50 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isOptimizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Regenerate</span>
              </button>
            )}
          </div>

          {/* Empty State */}
          {!hasGenerated ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-8 sm:p-10 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Ready when you are</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                Paste a <strong className="text-slate-800">Page URL</strong> or{' '}
                <strong className="text-slate-800">Raw Draft</strong> on the left and click{' '}
                <strong className="text-slate-800">Optimize</strong> to generate every tab at once.
              </p>
            </div>
          ) : (
            <>
              {isOptimizing && (
                <div className="flex items-center gap-2 rounded-xl bg-indigo-50 border border-indigo-200/80 px-3.5 py-2 text-xs font-semibold text-indigo-700">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Refining all tabs with Gemini AI...</span>
                </div>
              )}

              {/* TAB 1: SEO & Share Fixer */}
              {activeTab === 'seo' && (
                <div className="space-y-4">
                  {/* Title & Meta */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">Title & Meta Description</h3>
                      <div className="flex items-center gap-2">
                        <CopyButton
                          text={`Title: ${activeSeoTitle}\nMeta: ${activeMeta}`}
                          label="Copy"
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
                        <span className="text-xs font-semibold text-slate-600">SEO Title</span>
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
                        <span className="text-xs font-semibold text-slate-600">Meta Description</span>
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

                  {/* Direct Answer Summary */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MessageSquareQuote className="w-4 h-4 text-indigo-600" />
                        <h3 className="text-sm font-bold text-slate-900">Direct Answer Summary</h3>
                      </div>
                      <CopyButton text={activeDirectAnswer} label="Copy" size="sm" />
                    </div>
                    <textarea
                      rows={3}
                      value={activeDirectAnswer}
                      onChange={(e) => setEditedDirectAnswer(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm text-slate-700 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed resize-none"
                    />
                  </div>

                  {/* Live Previews */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Search & Share Preview</h3>
                      <button
                        type="button"
                        onClick={() => setShowDesktopPreview((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        {showDesktopPreview ? 'Hide Desktop' : 'Desktop Preview'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Google Mobile */}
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

                      {/* WhatsApp Share */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                            WhatsApp Share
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
                        <p className="text-xs text-slate-600 truncate">{breadcrumb}</p>
                        <p className="text-[19px] text-[#1a0dab] leading-snug">{desktopTitle.text}</p>
                        <p className="text-[13px] text-[#4d5156] mt-0.5">{desktopMeta.text}</p>
                      </div>
                    )}
                  </div>

                  {/* Headings + FAQs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <AlignLeft className="w-4 h-4 text-violet-600" />
                          H1–H3 Headings
                        </span>
                        <CopyButton text={headingsMarkdown} label="Copy" size="sm" />
                      </div>
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {headingsBlocks
                          .filter((b) => b.type !== 'p')
                          .map((b, i) => (
                            <div key={i} className="flex items-start gap-2 text-xs">
                              <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 font-bold uppercase text-[10px] shrink-0">
                                {b.type}
                              </span>
                              <span className="font-semibold text-slate-800 leading-snug">{b.text}</span>
                            </div>
                          ))}
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <HelpCircle className="w-4 h-4 text-amber-600" />
                          FAQs ({faqs.length})
                        </span>
                        <CopyButton text={faqsText} label="Copy" size="sm" />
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

              {/* TAB 2: Social Posts (Instant Switching, Zero Extra API Calls) */}
              {activeTab === 'share' && (
                <div className="space-y-4">
                  {/* Instant Writer Angle Bar */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                      {[
                        { id: 'viral', label: 'Viral Hook' },
                        { id: 'tips', label: 'Actionable Tips' },
                        { id: 'story', label: 'Creator Story' },
                      ].map((style) => (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => {
                            setPostStyle(style.id);
                            setEditingPlatform(null);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            postStyle === style.id
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {style.label}
                        </button>
                      ))}
                    </div>

                    {!hasGeminiKey && (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Add Google API Key
                      </button>
                    )}
                  </div>

                  {/* LinkedIn Post + First Comment */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#0A66C2] text-white flex items-center justify-center text-xs font-extrabold tracking-tight">
                          in
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">LinkedIn Post</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPlatform((cur) => (cur === 'linkedin' ? null : 'linkedin'))
                          }
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                        >
                          {editingPlatform === 'linkedin' ? 'Done' : 'Edit'}
                        </button>
                        <CopyButton text={linkedInPost} label="Copy" size="sm" />
                      </div>
                    </div>

                    {editingPlatform === 'linkedin' ? (
                      <textarea
                        rows={8}
                        value={linkedInPost}
                        onChange={(e) =>
                          setEditedPosts((prev) => ({
                            ...prev,
                            [postStyle]: { ...prev[postStyle], linkedIn: e.target.value },
                          }))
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

                    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                          First Comment
                        </p>
                        <p className="text-xs text-slate-700 mt-0.5 break-all">{linkedInFirstComment}</p>
                      </div>
                      <CopyButton
                        text={linkedInFirstComment}
                        label="Copy"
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
                        <h3 className="text-sm font-bold text-slate-900">WhatsApp Forward</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPlatform((cur) => (cur === 'whatsapp' ? null : 'whatsapp'))
                          }
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                        >
                          {editingPlatform === 'whatsapp' ? 'Done' : 'Edit'}
                        </button>
                        <CopyButton text={whatsAppForward} label="Copy" size="sm" />
                      </div>
                    </div>

                    {editingPlatform === 'whatsapp' ? (
                      <textarea
                        rows={7}
                        value={whatsAppForward}
                        onChange={(e) =>
                          setEditedPosts((prev) => ({
                            ...prev,
                            [postStyle]: { ...prev[postStyle], whatsApp: e.target.value },
                          }))
                        }
                        className="w-full px-3.5 py-3 text-sm rounded-xl border border-emerald-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                      />
                    ) : (
                      <div className="rounded-xl border border-emerald-200/80 bg-[#e7ffdb]/70 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {whatsAppForward}
                      </div>
                    )}
                  </div>

                  {/* X (Twitter) Mini-Thread */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-extrabold">
                          𝕏
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">X (Twitter) Thread</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPlatform((cur) => (cur === 'x' ? null : 'x'))}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                        >
                          {editingPlatform === 'x' ? 'Done' : 'Edit'}
                        </button>
                        <CopyButton text={xThread.join('\n\n')} label="Copy Thread" size="sm" />
                      </div>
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
                                setEditedPosts((prev) => ({
                                  ...prev,
                                  [postStyle]: { ...prev[postStyle], xThread: next },
                                }));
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
                              label="Copy"
                              variant="secondary"
                              size="sm"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Score & Coach */}
              {activeTab === 'coach' && basePackage && (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <SeoScoreGauge
                      score={combinedScore}
                      title="Current Page Score"
                      subtitle="Fixed 100-Point Rule Audit"
                    />
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          With Fixes
                        </p>
                        <p className="text-xl font-extrabold text-emerald-800">
                          {optimizedScore}/100
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Human Tone
                        </p>
                        <p className="text-xl font-extrabold text-slate-900">
                          {activeHumanScore}/100
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5">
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
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <GraduationCap className="w-4 h-4" />
                          </div>
                          <h3 className="text-sm font-bold text-slate-900">
                            SEO Coach & Score Breakdown
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 ml-9">
                          Consistent rule-based breakdown showing exact points earned and how to improve your page.
                        </p>
                      </div>
                      <CopyButton
                        text={auditSummaryText}
                        label="Copy Summary"
                        variant="secondary"
                        size="sm"
                      />
                    </div>

                    <ul className="space-y-3">
                      {auditChecks.map((item) => {
                        const missingPts = item.maxPoints - item.points;
                        return (
                          <li
                            key={item.id}
                            className={`rounded-xl border p-4 space-y-1.5 ${
                              item.status === 'pass'
                                ? 'bg-emerald-50/50 border-emerald-200/80'
                                : item.status === 'warn'
                                  ? 'bg-amber-50/60 border-amber-200/80'
                                  : 'bg-rose-50/60 border-rose-200/80'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                {item.category}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                                  item.status === 'pass'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : item.status === 'warn'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {item.points} / {item.maxPoints} pts
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900">{item.label}</p>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              <span className="font-semibold text-slate-700">Why: </span>
                              {item.why}
                            </p>
                            {missingPts > 0 && item.howToFix && (
                              <p className="text-xs text-slate-800 bg-white/80 border border-slate-200/70 rounded-lg px-2.5 py-2 leading-relaxed">
                                <span
                                  className={`font-bold ${
                                    item.status === 'pass' ? 'text-emerald-700' : 'text-indigo-700'
                                  }`}
                                >
                                  {item.status === 'pass' ? 'Optional boost' : 'How to fix'} (+{missingPts}{' '}
                                  {missingPts === 1 ? 'pt' : 'pts'}):{' '}
                                </span>
                                {item.howToFix}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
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
