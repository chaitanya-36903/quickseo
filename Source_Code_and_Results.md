# QuickSEO — Source Code & Results

**Live Local App:** `http://localhost:5173/`  
**Workspace Path:** `c:\Users\medib\OneDrive\Desktop\mprototype`

---

## 1. Performance Metrics & Verification Results

### Production Build & Linter (`npm run lint` & `npm run build`)
- **Linter (`oxlint`):** `0 warnings`, `0 errors` across `18` files (`79ms`)
- **Production Build (`vite build` v8.4.0):** Built in `1.11s` (`2162` modules transformed)
  - `dist/index.html`: `1.11 kB` (gzip: `0.67 kB`)
  - `dist/assets/index-Bd_xtP2C.css`: `42.34 kB` (gzip: `8.11 kB`)
  - `dist/assets/index-D73OkU2i.js`: `301.58 kB` (gzip: `93.34 kB`)

### Client-Side Rule Engine Benchmark (100 Iterations in Node)
Measured directly with `optimizePublishPackage` on the bakery sample (`title`, `rawDraft` with 2 AI clichés, `keyword: "Sourdough Bakery Austin"`, `url: "https://crustandcrumb.com/sourdough-bakery-austin"`):
- **Total Time (100 runs):** `69.47 ms`
- **Average Optimization Latency:** **`0.695 ms` per run** (sub-millisecond, 100% browser-side)
- **Generated Outputs Observed:**
  - `seoTitle`: `"Sourdough Bakery Austin — Crust & Crumb"` (`39 chars`)
  - `fluffRemoved`: `2` AI clichés stripped (`"In today's fast-paced world"` → `"Today"`, `"a true game-changer"` → `"genuinely helpful"`)
  - `humanScore`: `61` (computed on raw input before cleanup)
  - `combinedScore`: `69`
  - `faqsCount`: `3` customer FAQs generated
  - `xThreadCount`: `4` X (Twitter) mini-thread posts generated

*(Note: Live headless browser screenshot capture was not available in this terminal sandbox; you can capture fresh screenshots directly from your browser at `http://localhost:5173/` across the 3 tabs: **SEO & Share Fixer**, **Distribution Pack**, and **Score & Coach**.)*

---

## 2. Project Files to Upload / Reference

### Active 1-Page Application Files
- [App.jsx](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/App.jsx) (`1,585` bytes) — Main 1-page layout + Settings modal state
- [Navbar.jsx](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/components/Navbar.jsx) (`1,808` bytes) — Top navigation bar with `Free AI Key` trigger
- [PublishStudio.jsx](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/components/PublishStudio.jsx) (`47,741` bytes) — 2-column workspace (10-second input + 3 output tabs: SEO & Share Fixer, Distribution Pack, Score & Coach)
- [SeoScoreGauge.jsx](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/components/SeoScoreGauge.jsx) (`2,625` bytes) — Circular SVG `0–100` score gauge
- [CopyButton.jsx](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/components/CopyButton.jsx) (`1,777` bytes) — One-click clipboard copy button with fallback
- [SettingsModal.jsx](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/components/SettingsModal.jsx) (`6,980` bytes) — Optional Free Gemini API Key settings modal
- [seoEngine.js](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/utils/seoEngine.js) (`63,608` bytes) — Rule-based title/meta pixel-width optimizer, H1–H3 formatter, AI cliché detector, FAQ generator, and LinkedIn/WhatsApp/X content writer
- [urlFetcher.js](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/utils/urlFetcher.js) (`5,412` bytes) — Live URL metadata extractor (`microlink.io`, `allorigins.win`, `codetabs.com`, plus URL-slug fallback)
- [geminiClient.js](file:///c:/Users/medib/OneDrive/Desktop/mprototype/src/utils/geminiClient.js) (`5,790` bytes) — Optional client-side Gemini 2.5 Flash enhancement helper

---

## 3. Core Source Code (Ready to Paste)

### `src/App.jsx`
```jsx
import { useState } from 'react';
import Navbar from './components/Navbar';
import PublishStudio from './components/PublishStudio';
import SettingsModal from './components/SettingsModal';
import { loadGeminiSettings, saveGeminiSettings } from './utils/geminiClient';

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [geminiSettings, setGeminiSettings] = useState(loadGeminiSettings);

  const handleSaveSettings = (next) => {
    saveGeminiSettings(next);
    setGeminiSettings(next);
  };

  const hasAiKey = Boolean(geminiSettings.enabled && geminiSettings.apiKey);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar onOpenSettings={() => setSettingsOpen(true)} hasAiKey={hasAiKey} />

      <div className="flex-1">
        <PublishStudio geminiSettings={geminiSettings} />
      </div>

      <footer className="border-t border-slate-200/80 bg-white py-4 px-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            <strong className="text-slate-700">QuickSEO</strong> — AI SEO & Share Assistant for Small Businesses and
            Creators
          </p>
          <p>100% free • Zero login • Runs in your browser</p>
        </div>
      </footer>

      {settingsOpen && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          settings={geminiSettings}
          onSave={handleSaveSettings}
        />
      )}
    </div>
  );
}
```

### `src/components/Navbar.jsx`
```jsx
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
```

### `src/components/SeoScoreGauge.jsx`
```jsx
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

  let strokeColor = '#ef4444';
  let badgeBg = 'bg-rose-50 text-rose-700 border-rose-200';
  let statusText = 'Needs Work';

  if (clamped >= 80) {
    strokeColor = '#10b981';
    badgeBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    statusText = 'SEO Ready';
  } else if (clamped >= 55) {
    strokeColor = '#f59e0b';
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
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e2e8f0" strokeWidth={strokeWidth} />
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
          <span className="text-2xl font-extrabold tracking-tight text-slate-900 leading-none">{clamped}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">/ 100</span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{subtitle}</p>
        <h3 className="text-base font-bold text-slate-900 truncate">{title}</h3>
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border mt-1.5 ${badgeBg}`}>
          {statusText}
        </span>
      </div>
    </div>
  );
}
```

### `src/components/CopyButton.jsx`
```jsx
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function CopyButton({
  text = '',
  label = 'Copy Result',
  copiedLabel = 'Copied!',
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text || disabled) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const sizeClasses =
    size === 'sm' ? 'px-3 py-1.5 text-xs gap-1.5 rounded-lg' : 'px-4 py-2.5 text-sm gap-2 rounded-xl';

  const variantClasses = copied
    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
    : variant === 'primary'
      ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 shadow-sm'
      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-xs';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !text}
      className={`inline-flex items-center justify-center font-semibold border transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`}
    >
      {copied ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
```

### `src/utils/urlFetcher.js`
```js
// Live URL metadata extraction with multi-layer client-side fallbacks

export function normalizeUrl(raw = '') {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

export function isValidHttpUrl(raw = '') {
  try {
    const u = new URL(normalizeUrl(raw));
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}

export function extractBrandFromUrl(rawUrl = '') {
  try {
    const u = new URL(normalizeUrl(rawUrl));
    const host = u.hostname.replace(/^www\./, '');
    const core = host.split('.')[0] || host;
    return core.charAt(0).toUpperCase() + core.slice(1);
  } catch {
    return 'Your Brand';
  }
}

function humanizeSlug(pathname = '') {
  const clean = pathname.replace(/\/+$/, '').split('/').filter(Boolean).pop();
  if (!clean) return '';
  return clean
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function extractKeywordSuggestion(title = '', url = '') {
  try {
    const slugWords = humanizeSlug(new URL(normalizeUrl(url)).pathname);
    if (slugWords && slugWords.split(/\s+/).length >= 2 && slugWords.split(/\s+/).length <= 5) {
      return slugWords.toLowerCase();
    }
  } catch {
    // ignore URL parse error
  }
  const cleanTitle = title.split(/\s*[|\-—:]\s*/)[0]?.trim() || '';
  const words = cleanTitle
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return words.slice(0, 3).join(' ').toLowerCase();
}

function parseHtmlMeta(html, fallbackBrand, slugTitle, normalized) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const ogTitle =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content') ||
    doc.querySelector('title')?.textContent ||
    '';
  const ogDesc =
    doc.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="description"]')?.getAttribute('content') ||
    '';

  if (ogTitle.trim() || ogDesc.trim()) {
    const fetchedTitle = (ogTitle || slugTitle || fallbackBrand).trim();
    return {
      url: normalized,
      title: fetchedTitle,
      description: ogDesc.trim(),
      keyword: extractKeywordSuggestion(fetchedTitle, normalized),
      source: 'live',
    };
  }
  return null;
}

export async function fetchUrlMetadata(rawUrl) {
  const normalized = normalizeUrl(rawUrl);
  if (!isValidHttpUrl(normalized)) {
    throw new Error('Enter a valid URL starting with https://');
  }

  const parsedUrl = new URL(normalized);
  const brand = extractBrandFromUrl(normalized);
  const slugTitle = humanizeSlug(parsedUrl.pathname);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const data = json?.data;
      if (data && (data.title || data.description)) {
        const fetchedTitle = (data.title || slugTitle || brand).trim();
        return {
          url: normalized,
          title: fetchedTitle,
          description: (data.description || '').trim(),
          keyword: extractKeywordSuggestion(fetchedTitle, normalized),
          source: 'live',
        };
      }
    }
  } catch {
    // Fall through
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (json?.contents) {
        const parsed = parseHtmlMeta(json.contents, brand, slugTitle, normalized);
        if (parsed) return parsed;
      }
    }
  } catch {
    // Fall through
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const html = await res.text();
      if (html) {
        const parsed = parseHtmlMeta(html, brand, slugTitle, normalized);
        if (parsed) return parsed;
      }
    }
  } catch {
    // Fall through
  }

  const fallbackTitle = slugTitle ? `${slugTitle} — ${brand}` : brand;
  return {
    url: normalized,
    title: fallbackTitle,
    description: '',
    keyword: slugTitle ? slugTitle.toLowerCase() : '',
    source: 'slug',
  };
}
```

### `src/utils/geminiClient.js`
```js
const STORAGE_KEY_API = 'quickseo_gemini_api_key';
const STORAGE_KEY_ENABLED = 'quickseo_gemini_enabled';

export function loadGeminiSettings() {
  try {
    const apiKey = localStorage.getItem(STORAGE_KEY_API) || '';
    const enabledRaw = localStorage.getItem(STORAGE_KEY_ENABLED);
    const enabled = enabledRaw === null ? Boolean(apiKey) : enabledRaw === 'true';
    return { apiKey, enabled };
  } catch {
    return { apiKey: '', enabled: false };
  }
}

export function saveGeminiSettings({ apiKey, enabled }) {
  try {
    if (apiKey) localStorage.setItem(STORAGE_KEY_API, apiKey.trim());
    else localStorage.removeItem(STORAGE_KEY_API);
    localStorage.setItem(STORAGE_KEY_ENABLED, String(Boolean(enabled)));
  } catch {
    // Ignore storage errors
  }
}

async function callGemini(apiKey, prompt, expectJson = false) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.5,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Gemini API returned ${res.status}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini API');
  return expectJson ? JSON.parse(text) : text.trim();
}

export async function optimizeAllWithGemini(apiKey, { title, rawDraft, keyword, url }) {
  const prompt = `You are a practical SEO and social distribution assistant for small businesses and creators.
Input:
- Title: ${title || 'None'}
- Target Keyword: ${keyword || 'None'}
- URL: ${url || 'https://yoursite.com'}
- Raw Draft / Pitch: ${rawDraft || 'None'}

Return ONLY valid JSON with these exact keys:
{
  "seoTitle": "50-58 chars, includes target keyword near front, zero cut-off",
  "metaDescription": "140-152 chars, compelling, includes target keyword, zero cut-off",
  "headingsMarkdown": "Clean Markdown with # H1, ## H2, ### H3 and short 2-3 sentence paragraphs from the draft (no robotic AI cliches)",
  "faqs": [{"q": "...", "a": "..."}],
  "linkedInPost": "Strong 2-line hook before '...see more' fold, blank line, 3 punchy takeaways, and 'Link in the first comment'",
  "linkedInFirstComment": "Friendly 1-liner + ${url || 'https://yoursite.com'} + 3 hashtags",
  "whatsAppForward": "Short *bold*-formatted WhatsApp message with 2 bullets + ${url || 'https://yoursite.com'}",
  "xThread": ["1/4 ...", "2/4 ...", "3/4 ...", "4/4 ..."]
}
Rules: Give 3-4 FAQs. Zero AI cliches (never use delve, tapestry, game-changer, testament, unlock the power, in today's fast-paced world).`;

  return callGemini(apiKey, prompt, true);
}
```

---

## 4. Sample Output Verification (`vedantu.com` + `study` + `best website trusted`)

- **Fixed SEO Title:** `Study — vedantu.com | Official Guide`
- **Fixed Meta Description:** `vedantu.com for study: best website trusted with clear guides, practical resources, and fast access.`
- **LinkedIn Post Output:**
  > Most people struggle with study for one simple reason:  
  > They rely on scattered advice instead of one trusted place 👇  
  >  
  > Whether you’re starting from scratch or leveling up, Vedantu (best website trusted) helps you master study without the guesswork.  
  >  
  > Here’s what actually works:  
  > → Clear, structured study resources without hunting across 10 tabs  
  > → Trusted, accurate guidance you can rely on when deadlines are tight  
  > → Saves hours of trial and error so you stay consistent every day  
  >  
  > What’s your go-to resource for study right now? Drop it below 👇  
  > *(I put the direct link to Vedantu in the first comment so your feed stays clean 👇)*
- **WhatsApp Forward Output:**
  > 📌 *Study — Worth Saving (Vedantu)*  
  > If you or someone in this group needs a reliable site for *study*, check out *Vedantu* (best website trusted).  
  > ✅ Clear, structured study resources without hunting across 10 tabs  
  > ✅ Trusted, accurate guidance you can rely on when deadlines are tight  
  > ✅ Saves hours of trial and error so you stay consistent every day  
  > 🔗 Open here: https://www.vedantu.com/
