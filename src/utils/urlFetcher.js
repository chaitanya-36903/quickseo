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
    .filter(Boolean);
  // Keep connector words like 'of'/'in'/'for' inside 2-5 word titles so phrases stay intact
  return words.slice(0, 5).join(' ').toLowerCase();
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
  const noiseRegex = /^(menu|search|close|skip to|navigation|cookie|login|sign in|home)$/i;
  const headings = Array.from(doc.querySelectorAll('h2, h3'))
    .map((el) => el.textContent?.replace(/\s+/g, ' ').trim() || '')
    .filter((t) => t.length >= 4 && t.length <= 75 && !noiseRegex.test(t))
    .filter((t, idx, arr) => arr.indexOf(t) === idx)
    .slice(0, 5);

  const paras = Array.from(doc.querySelectorAll('p'))
    .map((p) => p.textContent?.replace(/\s+/g, ' ').trim() || '')
    .filter((t) => t.length >= 45 && t.length <= 360 && !/cookie|privacy policy|javascript/i.test(t))
    .slice(0, 3);

  const contextParts = [
    h1 ? `H1: ${h1}` : '',
    headings.length ? `Sections: ${headings.join(' | ')}` : '',
    ...paras.filter((p) => p !== ogDesc.trim()).slice(0, 2).map((p) => `Excerpt: ${p}`),
  ].filter(Boolean);

  if (ogTitle.trim() || ogDesc.trim() || contextParts.length) {
    const fetchedTitle = (ogTitle || h1 || slugTitle || fallbackBrand).trim();
    return {
      url: normalized,
      title: fetchedTitle,
      description: (ogDesc || paras[0] || '').trim(),
      pageContext: contextParts.join('\n'),
      headings,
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

async function fetchWikiSummary(titleCandidate = '') {
  const clean = titleCandidate.split(/[|\-—:]/)[0]?.trim();
  if (!clean || clean.length < 3 || clean.split(/\s+/).length > 6) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean)}`,
      { signal: controller.signal }
    );
    if (!res.ok) return '';
    const data = await res.json();
    if (data?.type === 'disambiguation' || !data?.extract) return '';
    return data.extract.slice(0, 420).trim();
  } catch {
    return '';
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

  let result;
  try {
    result = await Promise.any([
      fetchFromAllOrigins(normalized, brand, slugTitle),
      fetchFromMicrolink(normalized, brand, slugTitle),
      fetchFromCodeTabs(normalized, brand, slugTitle),
    ]);
  } catch {
    const fallbackTitle = slugTitle ? `${slugTitle} — ${brand}` : brand;
    result = {
      url: normalized,
      title: fallbackTitle,
      description: '',
      pageContext: '',
      headings: [],
      keyword: slugTitle ? slugTitle.toLowerCase() : '',
      source: 'slug',
    };
  }

  if (!result.pageContext || result.pageContext.length < 90) {
    const wikiExtract = await fetchWikiSummary(result.title || brand);
    if (wikiExtract) {
      result.pageContext = [result.pageContext, `Verified Summary: ${wikiExtract}`]
        .filter(Boolean)
        .join('\n');
    }
  }

  return result;
}
