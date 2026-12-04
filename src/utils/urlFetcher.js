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

async function fetchFromMicrolink(normalized, brand, slugTitle) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  try {
    const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('Microlink failed');
    const json = await res.json();
    const data = json?.data;
    if (data && (data.title || data.description)) {
      const fetchedTitle = (data.title || slugTitle || brand).trim();
      return {
        url: normalized,
        title: fetchedTitle,
        description: (data.description || '').trim(),
        pageContext: '',
        keyword: extractKeywordSuggestion(fetchedTitle, normalized),
        source: 'live',
      };
    }
    throw new Error('Empty Microlink metadata');
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromAllOrigins(normalized, brand, slugTitle) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('AllOrigins failed');
    const json = await res.json();
    const parsed = json?.contents ? parseHtmlMeta(json.contents, brand, slugTitle, normalized) : null;
    if (!parsed) throw new Error('Empty AllOrigins HTML');
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromCodeTabs(normalized, brand, slugTitle) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('CodeTabs failed');
    const html = await res.text();
    const parsed = html ? parseHtmlMeta(html, brand, slugTitle, normalized) : null;
    if (!parsed) throw new Error('Empty CodeTabs HTML');
    return parsed;
  } finally {
    clearTimeout(timer);
  }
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
    return await Promise.any([
      fetchFromAllOrigins(normalized, brand, slugTitle),
      fetchFromMicrolink(normalized, brand, slugTitle),
      fetchFromCodeTabs(normalized, brand, slugTitle),
    ]);
  } catch {
    const fallbackTitle = slugTitle ? `${slugTitle} — ${brand}` : brand;
    return {
      url: normalized,
      title: fallbackTitle,
      description: '',
      pageContext: '',
      keyword: slugTitle ? slugTitle.toLowerCase() : '',
      source: 'slug',
    };
  }
}
