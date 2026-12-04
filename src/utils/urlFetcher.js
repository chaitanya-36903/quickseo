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
  // Allow up to 6 words so phrases like "Best Private University in Tamil Nadu" stay intact
  const sliced = words.slice(0, words.length <= 7 ? 6 : 5).join(' ').toLowerCase();
  return sliced.replace(/\s+(?:in|of|for|and|the|to|with|on|at)$/i, '').trim();
}

function isNoiseText(text = '') {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return true;
  if (/^(menu|search|close|skip to|navigation|cookie|login|log in|sign in|sign up|register|home|back to top|read more|learn more|view all|see all|submit|accept|decline)$/i.test(clean)) {
    return true;
  }
  if (/cookie policy|privacy policy|terms of (use|service)|all rights reserved|enable javascript|your browser does not support|subscribe to our newsletter|follow us on/i.test(clean)) {
    return true;
  }
  if (/\bclose\b.*\bopen\b|\bopen\b.*\bclose\b/i.test(clean)) {
    return true;
  }
  if (clean.length >= 10 && /[A-Z]{4,}/.test(clean) && !/[a-z]/.test(clean)) {
    return true;
  }
  return false;
}

function isUsefulInfoboxValue(label = '', value = '') {
  if (!label || !value || value.length > 140) return false;
  return /^(type|established|founded|location|headquarters|campus|industry|products|services|focus|developer|license|motto|website|academic staff)$/i.test(
    label.trim()
  );
}

function hasEntityMatch(queryCandidate = '', returnedTitle = '') {
  if (!queryCandidate || !returnedTitle) return false;
  const stop = new Set(['the', 'of', 'in', 'for', 'and', 'official', 'site', 'home', 'page', 'welcome']);
  const qWords = queryCandidate
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));
  const rLower = returnedTitle.toLowerCase();
  if (qWords.length === 0) return false;
  const matched = qWords.filter((w) => rLower.includes(w)).length;
  // Single-word entities must match strongly; multi-word entities need majority overlap
  return qWords.length === 1 ? matched === 1 && qWords[0].length >= 4 : matched / qWords.length >= 0.6;
}

function buildStructuredDraft({ title = '', metaDesc = '', sections = [], looseItems = [], maxChars = 2100 }) {
  const parts = [];
  const seen = new Set();

  const pushUnique = (text) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return false;
    const key = clean.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    parts.push(clean);
    return true;
  };

  if (metaDesc && !isNoiseText(metaDesc)) {
    pushUnique(metaDesc);
  } else if (title) {
    pushUnique(title);
  }

  // Keep informative standalone paragraphs ahead of menu/list bullets so key descriptions aren't truncated
  const looseProse = looseItems.filter((item) => !item.startsWith('- '));
  const looseBullets = looseItems.filter((item) => item.startsWith('- '));
  for (const para of looseProse.slice(0, 4)) {
    pushUnique(para);
  }

  for (const sec of sections) {
    const headingClean = (sec.heading || '').replace(/\s+/g, ' ').trim();
    const bodyItems = (sec.items || []).filter((item) => {
      const norm = item.replace(/^-\s*/, '').toLowerCase();
      return !seen.has(norm) && !isNoiseText(item.replace(/^-\s*/, ''));
    });
    if (!bodyItems.length) continue;

    if (headingClean && !isNoiseText(headingClean)) {
      parts.push(`\n## ${headingClean}`);
    }
    for (const item of bodyItems) {
      const isBullet = item.startsWith('- ');
      const raw = item.replace(/^-\s*/, '').replace(/\s+/g, ' ').trim();
      const key = raw.toLowerCase();
      if (!raw || seen.has(key)) continue;
      seen.add(key);
      parts.push(isBullet ? `- ${raw}` : raw);
    }
    if (parts.join('\n').length >= maxChars) break;
  }

  for (const item of looseBullets) {
    if (parts.join('\n').length >= maxChars) break;
    const raw = item.replace(/^-\s*/, '').replace(/\s+/g, ' ').trim();
    const key = raw.toLowerCase();
    if (!raw || seen.has(key) || isNoiseText(raw)) continue;
    seen.add(key);
    parts.push(`- ${raw}`);
  }

  const combined = parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (combined.length <= maxChars) return combined;
  const sliced = combined.slice(0, maxChars);
  const lastNewline = sliced.lastIndexOf('\n');
  const lastPeriod = sliced.lastIndexOf('. ');
  const cut = Math.max(lastNewline, lastPeriod + 1);
  return (cut > maxChars * 0.65 ? sliced.slice(0, cut) : sliced).trim();
}

function extractJsonLdSignals(doc) {
  const facts = [];
  const faqs = [];
  let ldDesc = '';

  const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  for (const script of scripts.slice(0, 6)) {
    try {
      const raw = JSON.parse(script.textContent || '{}');
      const nodes = Array.isArray(raw) ? raw : raw['@graph'] ? raw['@graph'] : [raw];
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        if (!ldDesc && typeof node.description === 'string' && node.description.length >= 35) {
          ldDesc = node.description.replace(/\s+/g, ' ').trim();
        }
        if (typeof node.foundingDate === 'string' && node.foundingDate.trim()) {
          facts.push(`Founded: ${node.foundingDate.trim()}`);
        }
        if (node.address && typeof node.address === 'object') {
          const loc = [node.address.addressLocality, node.address.addressRegion, node.address.addressCountry]
            .filter(Boolean)
            .join(', ');
          if (loc) facts.push(`Location: ${loc}`);
        }
        if (Array.isArray(node.mainEntity)) {
          for (const item of node.mainEntity.slice(0, 4)) {
            const q = item?.name;
            const a = item?.acceptedAnswer?.text;
            if (typeof q === 'string' && typeof a === 'string' && q.length > 8 && a.length > 15) {
              faqs.push({ q: q.replace(/\s+/g, ' ').trim(), a: a.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() });
            }
          }
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  return { ldDesc, facts: [...new Set(facts)].slice(0, 4), faqs: faqs.slice(0, 4) };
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

  const jsonLd = extractJsonLdSignals(doc);
  const h1 = doc.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() || '';

  // Remove chrome & non-content blocks before extracting informative sections
  const bodyClone = doc.body?.cloneNode(true);
  if (bodyClone) {
    bodyClone
      .querySelectorAll('script, style, noscript, svg, iframe, nav, footer, [role="navigation"], [aria-hidden="true"]')
      .forEach((el) => el.remove());
  }

  const primaryContainer =
    bodyClone?.querySelector('main, article, [role="main"]') || bodyClone;

  const sections = [];
  const headings = [];
  const looseItems = [];
  let activeSection = null;

  if (primaryContainer) {
    const elements = Array.from(primaryContainer.querySelectorAll('h2, h3, p, li, blockquote, dd'));
    for (const el of elements) {
      const tag = el.tagName.toLowerCase();
      const text = el.textContent?.replace(/\s+/g, ' ').trim() || '';
      if (!text || isNoiseText(text)) continue;

      if (tag === 'h2' || tag === 'h3') {
        if (text.length >= 4 && text.length <= 85) {
          if (!headings.includes(text)) headings.push(text);
          activeSection = { heading: text, items: [] };
          sections.push(activeSection);
        }
        continue;
      }

      const wordCount = text.split(/\s+/).length;
      if (tag === 'li') {
        // Keep substantive informative list items, skip tiny nav links
        if (wordCount >= 4 && text.length >= 24 && text.length <= 240 && !el.querySelector('ul, ol')) {
          const formatted = `- ${text}`;
          if (activeSection && activeSection.items.length < 4) {
            activeSection.items.push(formatted);
          } else {
            looseItems.push(formatted);
          }
        }
        continue;
      }

      if (text.length >= 38 && text.length <= 480 && wordCount >= 6) {
        if (activeSection && activeSection.items.length < 3) {
          activeSection.items.push(text);
        } else {
          looseItems.push(text);
        }
      }
    }
  }

  if (jsonLd.facts.length) {
    sections.push({
      heading: 'Key Facts',
      items: jsonLd.facts.map((f) => `- ${f}`),
    });
  }

  const leadDesc = (ogDesc || jsonLd.ldDesc || looseItems.find((i) => !i.startsWith('- ')) || '').trim();
  const fetchedTitle = (ogTitle || h1 || slugTitle || fallbackBrand).trim();

  const rawDraft = buildStructuredDraft({
    title: fetchedTitle,
    metaDesc: leadDesc,
    sections: sections.slice(0, 8),
    looseItems: looseItems.slice(0, 12),
  });

  const cleanHeadings = headings.slice(0, 8);
  const contextParts = [
    h1 ? `H1: ${h1}` : '',
    cleanHeadings.length ? `Sections: ${cleanHeadings.join(' | ')}` : '',
    ...looseItems
      .filter((p) => !p.startsWith('- ') && p !== leadDesc)
      .slice(0, 3)
      .map((p) => `Excerpt: ${p}`),
    ...jsonLd.faqs.map((f) => `FAQ: ${f.q} => ${f.a}`),
  ].filter(Boolean);

  if (ogTitle.trim() || leadDesc || rawDraft.length > 30 || contextParts.length) {
    return {
      url: normalized,
      title: fetchedTitle,
      description: leadDesc,
      rawDraft,
      pageContext: contextParts.join('\n'),
      headings: cleanHeadings,
      keyword: extractKeywordSuggestion(fetchedTitle, normalized),
      source: 'live',
    };
  }
  return null;
}

function parseJinaMarkdown(mdText = '', fallbackBrand, slugTitle, normalized) {
  if (!mdText || mdText.trim().startsWith('{')) return null;

  const titleMatch = mdText.match(/^Title:\s*(.+)$/m);
  const bodyStart = mdText.indexOf('Markdown Content:');
  let body = (bodyStart !== -1 ? mdText.slice(bodyStart + 17) : mdText).replace(/\r/g, '');
  // Multiple passes cleanly handle nested badges/image-links like [![img](u1) Text](u2) and empty [](u)
  for (let pass = 0; pass < 3; pass++) {
    body = body
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, ' $1 ');
  }
  body = body.replace(/!\[\]|\[\]/g, '');

  const lines = body.split('\n').map((l) => l.trim());
  const sections = [];
  const headings = [];
  const looseItems = [];
  let h1 = '';
  let activeSection = null;

  for (const rawLine of lines) {
    if (!rawLine || /^[-=*_]{3,}$/.test(rawLine)) continue;
    // Skip residual raw URLs or markdown artifacts
    if (/^https?:\/\/\S+$/i.test(rawLine)) continue;

    const h1Match = rawLine.match(/^#\s+(.+)/);
    if (h1Match) {
      const text = h1Match[1].replace(/\s+/g, ' ').trim();
      if (!h1 && text.length >= 3 && !isNoiseText(text)) h1 = text;
      continue;
    }

    const hSubMatch = rawLine.match(/^#{2,3}\s+(.+)/);
    if (hSubMatch) {
      const text = hSubMatch[1].replace(/\s+/g, ' ').trim();
      if (text.length >= 4 && text.length <= 85 && !isNoiseText(text)) {
        if (!headings.includes(text)) headings.push(text);
        activeSection = { heading: text, items: [] };
        sections.push(activeSection);
      }
      continue;
    }

    if (isNoiseText(rawLine)) continue;

    const bulletMatch = rawLine.match(/^(?:[-*•]|\d+\.)\s+(.+)/);
    if (bulletMatch) {
      const cleanBullet = bulletMatch[1]
        .replace(/`([^`]+)`/g, ' $1 ')
        .replace(/\*\*|__/g, '')
        .replace(/(^|\s)_([^_\n]+)_(?=\s|[.,;:!?]|$)/g, '$1$2')
        .replace(/\s+/g, ' ')
        .replace(/\s+([.,;:!?)])/g, '$1')
        .trim();
      const words = cleanBullet.split(/\s+/).length;
      if (!isNoiseText(cleanBullet) && words >= 4 && cleanBullet.length >= 24 && cleanBullet.length <= 240) {
        const formatted = `- ${cleanBullet}`;
        if (activeSection && activeSection.items.length < 4) {
          activeSection.items.push(formatted);
        } else {
          looseItems.push(formatted);
        }
      }
      continue;
    }

    const cleanPara = rawLine
      .replace(/`([^`]+)`/g, ' $1 ')
      .replace(/\*\*|__/g, '')
      .replace(/(^|\s)_([^_\n]+)_(?=\s|[.,;:!?]|$)/g, '$1$2')
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,;:!?)])/g, '$1')
      .trim();
    const wordCount = cleanPara.split(/\s+/).length;
    if (!isNoiseText(cleanPara) && wordCount >= 6 && cleanPara.length >= 38 && cleanPara.length <= 480) {
      if (activeSection && activeSection.items.length < 3) {
        activeSection.items.push(cleanPara);
      } else {
        looseItems.push(cleanPara);
      }
    }
  }

  const fetchedTitle = (titleMatch?.[1] || h1 || slugTitle || fallbackBrand).trim();
  const leadParagraph =
    looseItems.find((i) => !i.startsWith('- ')) ||
    sections.flatMap((s) => s.items).find((i) => !i.startsWith('- ')) ||
    '';

  const rawDraft = buildStructuredDraft({
    title: fetchedTitle,
    metaDesc: leadParagraph,
    sections: sections.slice(0, 8),
    looseItems: looseItems.slice(0, 12),
  });

  if (rawDraft.length < 60 && !titleMatch) return null;

  const cleanHeadings = headings.slice(0, 8);
  const contextParts = [
    h1 ? `H1: ${h1}` : '',
    cleanHeadings.length ? `Sections: ${cleanHeadings.join(' | ')}` : '',
    ...looseItems
      .filter((p) => !p.startsWith('- ') && p !== leadParagraph)
      .slice(0, 3)
      .map((p) => `Excerpt: ${p}`),
  ].filter(Boolean);

  return {
    url: normalized,
    title: fetchedTitle,
    description: leadParagraph,
    rawDraft,
    pageContext: contextParts.join('\n'),
    headings: cleanHeadings,
    keyword: extractKeywordSuggestion(fetchedTitle, normalized),
    source: 'live',
  };
}

async function fetchFromJina(normalized, brand, slugTitle) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(`https://r.jina.ai/${normalized}`, {
      signal: controller.signal,
      headers: { Accept: 'text/plain' },
    });
    if (!res.ok) throw new Error('Jina failed');
    const mdText = await res.text();
    const parsed = parseJinaMarkdown(mdText, brand, slugTitle, normalized);
    if (!parsed) throw new Error('Empty Jina content');
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromMicrolink(normalized, brand, slugTitle) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(normalized)}`, {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('Microlink failed');
    const json = await res.json();
    const data = json?.data;
    if (data && (data.title || data.description)) {
      const fetchedTitle = (data.title || slugTitle || brand).trim();
      const desc = (data.description || '').trim();
      return {
        url: normalized,
        title: fetchedTitle,
        description: desc,
        rawDraft: desc,
        pageContext: '',
        headings: [],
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
  const timer = setTimeout(() => controller.abort(), 5500);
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
  const timer = setTimeout(() => controller.abort(), 5500);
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

function sliceToSentence(text = '', maxChars = 650) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sub = clean.slice(0, maxChars);
  const lastPeriod = Math.max(sub.lastIndexOf('. '), sub.lastIndexOf('! '), sub.lastIndexOf('? '));
  if (lastPeriod >= maxChars * 0.45) {
    return sub.slice(0, lastPeriod + 1).trim();
  }
  const lastSpace = sub.lastIndexOf(' ');
  return (lastSpace > 40 ? sub.slice(0, lastSpace) : sub).trim();
}

async function fetchWikiSummary(titleCandidate = '') {
  const clean = titleCandidate.split(/[|\-—:]/)[0]?.trim();
  if (!clean || clean.length < 3 || clean.split(/\s+/).length > 6) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean)}`,
      { signal: controller.signal }
    );
    if (!res.ok) return '';
    const data = await res.json();
    if (data?.type === 'disambiguation' || !data?.extract) return '';
    if (!hasEntityMatch(clean, data?.title || clean)) return '';
    return sliceToSentence(data.extract, 640);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function fetchDuckDuckGoSummary(titleCandidate = '') {
  const clean = titleCandidate.split(/[|\-—:]/)[0]?.trim();
  if (!clean || clean.length < 3 || clean.split(/\s+/).length > 6) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const res = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}&format=json&no_html=1&skip_disambig=1`,
      { signal: controller.signal }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const heading = data?.Heading || '';
    if (heading && !hasEntityMatch(clean, heading)) return null;
    const abstract = (data?.AbstractText || '').trim();
    const facts = (data?.Infobox?.content || [])
      .filter((item) => isUsefulInfoboxValue(item?.label, item?.value))
      .map((item) => `- ${item.label.trim()}: ${String(item.value).replace(/\s+/g, ' ').trim()}`)
      .slice(0, 6);
    if (!abstract && !facts.length) return null;
    return { abstract: sliceToSentence(abstract, 680), facts };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function mergeFetchResults(results = []) {
  const valid = results.filter(Boolean);
  if (!valid.length) return null;
  valid.sort((a, b) => (b.rawDraft?.length || 0) - (a.rawDraft?.length || 0));
  const best = { ...valid[0] };
  for (const r of valid.slice(1)) {
    if (!best.title && r.title) best.title = r.title;
    if (!best.description && r.description) best.description = r.description;
    if ((!best.headings || !best.headings.length) && r.headings?.length) best.headings = r.headings;
    if (!best.pageContext && r.pageContext) best.pageContext = r.pageContext;
  }
  return best;
}

export async function fetchUrlMetadata(rawUrl) {
  const normalized = normalizeUrl(rawUrl);
  if (!isValidHttpUrl(normalized)) {
    throw new Error('Enter a valid URL starting with https://');
  }

  const parsedUrl = new URL(normalized);
  const brand = extractBrandFromUrl(normalized);
  const slugTitle = humanizeSlug(parsedUrl.pathname);

  const richFetchers = [
    fetchFromJina(normalized, brand, slugTitle),
    fetchFromAllOrigins(normalized, brand, slugTitle),
    fetchFromCodeTabs(normalized, brand, slugTitle),
  ];
  const metaFetcher = fetchFromMicrolink(normalized, brand, slugTitle);

  let result = null;
  try {
    // Return immediately when any full-content fetcher succeeds, or settle with Microlink
    result = await new Promise((resolve, reject) => {
      const settledRich = [];
      let metaResult = null;
      let resolved = false;
      let finishedCount = 0;
      const total = richFetchers.length + 1;
      let graceTimer = null;

      const finish = (val) => {
        if (resolved) return;
        resolved = true;
        if (graceTimer) clearTimeout(graceTimer);
        resolve(val);
      };

      const checkDone = () => {
        if (finishedCount >= total) {
          const merged = mergeFetchResults([...settledRich, metaResult]);
          if (merged) finish(merged);
          else reject(new Error('All fetchers failed'));
        }
      };

      richFetchers.forEach((p) => {
        p.then((val) => {
          settledRich.push(val);
          if ((val?.rawDraft?.length || 0) >= 220) {
            finish(mergeFetchResults([...settledRich, metaResult]));
          }
        })
          .catch(() => {})
          .finally(() => {
            finishedCount++;
            checkDone();
          });
      });

      metaFetcher
        .then((val) => {
          metaResult = val;
          // Give HTML/Jina fetchers up to 1.8s extra to return rich body before falling back to Microlink
          graceTimer = setTimeout(() => {
            finish(mergeFetchResults([...settledRich, metaResult]));
          }, 1800);
        })
        .catch(() => {})
        .finally(() => {
          finishedCount++;
          checkDone();
        });
    });
  } catch {
    const fallbackTitle = slugTitle ? `${slugTitle} — ${brand}` : brand;
    result = {
      url: normalized,
      title: fallbackTitle,
      description: '',
      rawDraft: '',
      pageContext: '',
      headings: [],
      keyword: slugTitle ? slugTitle.toLowerCase() : '',
      source: 'slug',
    };
  }

  const hasExplanatoryLead =
    /\b(is a|is the|is an|library for|platform for|helps|offers|provides|university for|research university|built for|designed to)\b/i.test(
      (result.description || result.rawDraft || '').slice(0, 280)
    );

  // Enrich sparse sites or headline-first pages with verified public overview & facts
  if (!result.rawDraft || result.rawDraft.length < 420 || !hasExplanatoryLead) {
    const titleHead = (result.title || '').split(/[|\-—:]/)[0]?.trim() || '';
    const candidates = [...new Set([titleHead, brand].filter((c) => c && c.length >= 4))];
    const primaryQuery = candidates[0] || brand;
    const secondaryQuery = candidates[1] && candidates[1].toLowerCase() !== primaryQuery.toLowerCase() ? candidates[1] : '';

    const [wikiPrimary, ddgPrimary, wikiBrand, ddgBrand] = await Promise.all([
      fetchWikiSummary(primaryQuery),
      fetchDuckDuckGoSummary(primaryQuery),
      secondaryQuery ? fetchWikiSummary(secondaryQuery) : Promise.resolve(''),
      secondaryQuery ? fetchDuckDuckGoSummary(secondaryQuery) : Promise.resolve(null),
    ]);

    const ddg = ddgPrimary?.abstract ? ddgPrimary : ddgBrand?.abstract ? ddgBrand : ddgPrimary || ddgBrand;
    const verifiedOverview = ddg?.abstract || wikiPrimary || wikiBrand || '';
    const contextAdditions = [];

    if (verifiedOverview && !result.rawDraft?.toLowerCase().includes(verifiedOverview.slice(0, 35).toLowerCase())) {
      contextAdditions.push(`Verified Summary: ${verifiedOverview}`);
    }
    if (ddg?.facts?.length) {
      contextAdditions.push(`Key Facts: ${ddg.facts.map((f) => f.replace(/^-\s*/, '')).join(' | ')}`);
    }

    if (verifiedOverview && !result.rawDraft?.toLowerCase().includes(verifiedOverview.slice(0, 35).toLowerCase())) {
      const factSection = ddg?.facts?.length
        ? `\n## Key Facts\n${ddg.facts.join('\n')}`
        : '';
      let combinedDraft = '';
      if (!hasExplanatoryLead) {
        const pageContent = result.rawDraft?.trim()
          ? `\n\n## Page Highlights\n${result.rawDraft.trim()}`
          : '';
        combinedDraft = `${verifiedOverview}${factSection}${pageContent}`;
        if (!result.description || result.description.length < 70 || !hasExplanatoryLead) {
          result.description = verifiedOverview.split(/(?<=[.!?])\s+/)[0] || result.description;
        }
      } else {
        const extra = [
          `## Overview\n${verifiedOverview}`,
          factSection.trim(),
        ]
          .filter(Boolean)
          .join('\n\n');
        combinedDraft = [result.rawDraft?.trim(), extra].filter(Boolean).join('\n\n');
      }
      if (combinedDraft.length > 2100) {
        const sub = combinedDraft.slice(0, 2100);
        const cut = Math.max(sub.lastIndexOf('\n'), sub.lastIndexOf('. ') + 1);
        combinedDraft = (cut > 1300 ? sub.slice(0, cut) : sub).trim();
      }
      result.rawDraft = combinedDraft.trim();
    }

    if (contextAdditions.length) {
      result.pageContext = [result.pageContext, ...contextAdditions].filter(Boolean).join('\n');
    }
  }

  if (!result.rawDraft && result.description) {
    result.rawDraft = result.description;
  }

  return result;
}
