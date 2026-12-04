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
  const clean = pathname
    .replace(/\/+$/, '')
    .split('/')
    .filter(Boolean)
    .pop();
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

  const h1 = doc.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() || '';
  const h2s = Array.from(doc.querySelectorAll('h2'))
    .slice(0, 3)
    .map((el) => el.textContent?.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const firstPara =
    Array.from(doc.querySelectorAll('p'))
      .map((p) => p.textContent?.replace(/\s+/g, ' ').trim() || '')
      .find((t) => t.length >= 45 && t.length <= 400) || '';

  const contextParts = [
    h1 ? `H1: ${h1}` : '',
    h2s.length ? `Sections: ${h2s.join(' | ')}` : '',
    firstPara && firstPara !== ogDesc.trim() ? `Excerpt: ${firstPara}` : '',
  ].filter(Boolean);

  if (ogTitle.trim() || ogDesc.trim() || contextParts.length) {
    const fetchedTitle = (ogTitle || h1 || slugTitle || fallbackBrand).trim();
    return {
      url: normalized,
      title: fetchedTitle,
      description: (ogDesc || firstPara).trim(),
      pageContext: contextParts.join('\n'),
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

  // Layer 1: Microlink public metadata API (free, CORS-enabled)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(normalized)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const data = json?.data;
      if (data && (data.title || data.description)) {
        const fetchedTitle = (data.title || slugTitle || brand).trim();
        const fetchedDesc = (data.description || '').trim();
        return {
          url: normalized,
          title: fetchedTitle,
          description: fetchedDesc,
          keyword: extractKeywordSuggestion(fetchedTitle, normalized),
          source: 'live',
        };
      }
    }
  } catch {
    // Fall through to Layer 2
  }

  // Layer 2: AllOrigins CORS HTML fetch
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://api.allorigins.win/get?url=${encodeURIComponent(normalized)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (json?.contents) {
        const parsed = parseHtmlMeta(json.contents, brand, slugTitle, normalized);
        if (parsed) return parsed;
      }
    }
  } catch {
    // Fall through to Layer 3
  }

  // Layer 3: CodeTabs CORS proxy fallback
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(normalized)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const html = await res.text();
      if (html) {
        const parsed = parseHtmlMeta(html, brand, slugTitle, normalized);
        if (parsed) return parsed;
      }
    }
  } catch {
    // Fall through to Layer 4
  }

  // Layer 4: Smart URL brand + slug fallback (works even offline)
  const fallbackTitle = slugTitle ? `${slugTitle} — ${brand}` : brand;
  return {
    url: normalized,
    title: fallbackTitle,
    description: '',
    keyword: slugTitle ? slugTitle.toLowerCase() : '',
    source: 'slug',
  };
}
