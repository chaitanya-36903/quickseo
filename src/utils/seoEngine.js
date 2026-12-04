// Client-side, zero-dependency SEO analysis, formatting, fluff-stripping, and local content engine

// ---------------------------------------------------------------------------
// 1. Pixel Measurement Helpers (Canvas-based accurate SERP width estimation)
// ---------------------------------------------------------------------------
let measureCtx = null;

export function measureTextPx(text = '', font = '20px Arial, sans-serif') {
  if (!text) return 0;
  if (typeof document === 'undefined') {
    return text.length * 9;
  }
  if (!measureCtx) {
    const canvas = document.createElement('canvas');
    measureCtx = canvas.getContext('2d');
  }
  if (!measureCtx) return text.length * 9;
  measureCtx.font = font;
  return Math.round(measureCtx.measureText(text).width);
}

export function truncateToPixels(text = '', maxPx = 580, font = '20px Arial, sans-serif') {
  if (!text) return { text: '', truncated: false };
  if (measureTextPx(text, font) <= maxPx) {
    return { text, truncated: false };
  }
  const ellipsis = '...';
  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = text.slice(0, mid).trimEnd() + ellipsis;
    if (measureTextPx(candidate, font) <= maxPx) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  const sliced = text.slice(0, low).trimEnd();
  return { text: sliced + ellipsis, truncated: true };
}

export function truncateToChars(text = '', maxChars = 155) {
  if (!text) return { text: '', truncated: false };
  if (text.length <= maxChars) return { text, truncated: false };
  const cut = text.slice(0, maxChars - 3);
  const lastSpace = cut.lastIndexOf(' ');
  const clean = lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut;
  return { text: clean.trimEnd() + '...', truncated: true };
}

// ---------------------------------------------------------------------------
// 2. Tool 1: Cut-Off Title & Meta Fixer Engine
// ---------------------------------------------------------------------------
export const DESKTOP_TITLE_MAX_PX = 580;
export const MOBILE_TITLE_MAX_PX = 520;
export const DESKTOP_META_MAX_PX = 920;
export const MOBILE_META_MAX_PX = 680;

export function analyzeTitleMeta({ title = '', meta = '', keyword = '', url = '' }) {
  const cleanTitle = title.trim();
  const cleanMeta = meta.trim();
  const cleanKeyword = keyword.trim().toLowerCase();
  const cleanUrl = url.trim();

  const titleChars = cleanTitle.length;
  const metaChars = cleanMeta.length;

  const titleDesktopPx = measureTextPx(cleanTitle, '20px Arial, sans-serif');
  const titleMobilePx = measureTextPx(cleanTitle, '18px Arial, sans-serif');
  const metaDesktopPx = measureTextPx(cleanMeta, '14px Arial, sans-serif');
  const metaMobilePx = measureTextPx(cleanMeta, '14px Arial, sans-serif');

  const titleCutDesktop = titleDesktopPx > DESKTOP_TITLE_MAX_PX || titleChars > 60;
  const titleCutMobile = titleMobilePx > MOBILE_TITLE_MAX_PX || titleChars > 56;
  const metaCutDesktop = metaDesktopPx > DESKTOP_META_MAX_PX || metaChars > 160;
  const metaCutMobile = metaChars > 125;

  const hasKeywordInTitle = cleanKeyword
    ? cleanTitle.toLowerCase().includes(cleanKeyword)
    : null;
  const keywordEarlyInTitle =
    cleanKeyword && hasKeywordInTitle
      ? cleanTitle.toLowerCase().indexOf(cleanKeyword) <= Math.max(25, Math.floor(cleanTitle.length * 0.45))
      : false;
  const hasKeywordInMeta = cleanKeyword
    ? cleanMeta.toLowerCase().includes(cleanKeyword)
    : null;

  let score = 0;
  const checks = [];

  // Title length check (35 pts)
  if (!cleanTitle) {
    checks.push({
      id: 'title-len',
      passed: false,
      status: 'error',
      label: 'Missing Page Title',
      why: 'Google needs a clear page title to understand your page and show a clickable blue headline in search results.',
    });
  } else if (titleCutDesktop) {
    score += 14;
    checks.push({
      id: 'title-len',
      passed: false,
      status: 'error',
      label: `Title will get cut off (${titleChars} chars / ${titleDesktopPx}px)`,
      why: 'Google chops titles wider than ~580px (around 60 characters) with "...". Keep it between 50–60 characters so readers see your full message.',
    });
  } else if (titleChars < 35) {
    score += 20;
    checks.push({
      id: 'title-len',
      passed: false,
      status: 'warn',
      label: `Title is a bit short (${titleChars} chars)`,
      why: 'Aim for 50–60 characters. Using the extra space lets you include what you offer and where you are located.',
    });
  } else if (titleChars >= 50 && titleChars <= 60) {
    score += 35;
    checks.push({
      id: 'title-len',
      passed: true,
      status: 'pass',
      label: `Title length is in the sweet spot (${titleChars} chars, ${titleDesktopPx}px)`,
      why: 'Your title fits cleanly on Google Desktop, Mobile, and WhatsApp without getting chopped off.',
    });
  } else {
    score += 30;
    checks.push({
      id: 'title-len',
      passed: true,
      status: 'pass',
      label: `Title fits without cut-off (${titleChars} chars, ${titleDesktopPx}px)`,
      why: 'No cut-off on Google! Adding a few more helpful words (up to 50–60 chars) can make it even more clickable.',
    });
  }

  // Meta description check (30 pts)
  if (!cleanMeta) {
    checks.push({
      id: 'meta-len',
      passed: false,
      status: 'error',
      label: 'Missing Meta Description',
      why: 'Without a meta description, Google and WhatsApp pull random text from your page, which often looks messy and lowers clicks.',
    });
  } else if (metaCutDesktop) {
    score += 12;
    checks.push({
      id: 'meta-len',
      passed: false,
      status: 'error',
      label: `Meta description is too long (${metaChars} chars / ${metaDesktopPx}px)`,
      why: 'Descriptions over 155–160 characters get truncated with "...". Tightening it keeps your call-to-action visible.',
    });
  } else if (metaChars < 100) {
    score += 18;
    checks.push({
      id: 'meta-len',
      passed: false,
      status: 'warn',
      label: `Meta description is short (${metaChars} chars)`,
      why: 'Aim for 140–155 characters. That gives shoppers enough detail to trust your link and click.',
    });
  } else if (metaChars >= 135 && metaChars <= 158) {
    score += 30;
    checks.push({
      id: 'meta-len',
      passed: true,
      status: 'pass',
      label: `Meta description fits ideally (${metaChars} chars)`,
      why: 'Right in the 140–155 character sweet spot—big enough to persuade readers, short enough to avoid cut-offs.',
    });
  } else {
    score += 25;
    checks.push({
      id: 'meta-len',
      passed: true,
      status: 'pass',
      label: `Meta description fits cleanly (${metaChars} chars)`,
      why: 'Your snippet fits comfortably inside Google search results without awkward truncation.',
    });
  }

  // Keyword placement checks (25 pts)
  if (!cleanKeyword) {
    score += 12;
    checks.push({
      id: 'keyword',
      passed: false,
      status: 'warn',
      label: 'Add a Target Keyword to score relevance',
      why: 'Enter the exact phrase your customer searches on Google (e.g., "custom cakes Austin") so we can check placement.',
    });
  } else {
    if (hasKeywordInTitle) {
      score += keywordEarlyInTitle ? 15 : 11;
      checks.push({
        id: 'kw-title',
        passed: true,
        status: 'pass',
        label: keywordEarlyInTitle
          ? 'Target keyword appears near the start of your title'
          : 'Target keyword appears in your title',
        why: 'Putting your main keyword near the front helps Google match your page quickly and catches scanners’ eyes on mobile.',
      });
    } else {
      checks.push({
        id: 'kw-title',
        passed: false,
        status: 'error',
        label: `Target keyword "${keyword.trim()}" is missing from Title`,
        why: 'Google weighs words in the page title heavily. Including your main search phrase naturally helps you rank higher.',
      });
    }

    if (hasKeywordInMeta) {
      score += 10;
      checks.push({
        id: 'kw-meta',
        passed: true,
        status: 'pass',
        label: 'Target keyword appears in Meta Description',
        why: 'Google bolds matching search words inside your description, making your link stand out on the page.',
      });
    } else {
      checks.push({
        id: 'kw-meta',
        passed: false,
        status: 'warn',
        label: `Add "${keyword.trim()}" into your Meta Description`,
        why: 'When searchers see their exact search words bolded in your description, they are much more likely to click.',
      });
    }
  }

  // URL check (10 pts)
  if (cleanUrl && /^https?:\/\/.+\..+/i.test(cleanUrl)) {
    const isShortClean = cleanUrl.length <= 65 && !cleanUrl.includes('?');
    score += isShortClean ? 10 : 7;
    checks.push({
      id: 'url',
      passed: true,
      status: isShortClean ? 'pass' : 'warn',
      label: isShortClean ? 'Clean, readable URL structure' : 'URL works, though shorter slugs look cleaner',
      why: 'Short, readable URLs look trustworthy on Google and when shared in WhatsApp chats.',
    });
  } else if (cleanUrl) {
    score += 5;
    checks.push({
      id: 'url',
      passed: false,
      status: 'warn',
      label: 'Include https:// in your page URL',
      why: 'Valid HTTPS links ensure WhatsApp and social apps generate rich link preview cards properly.',
    });
  }

  return {
    score: Math.min(100, Math.max(0, Math.round(score))),
    titleChars,
    metaChars,
    titleDesktopPx,
    titleMobilePx,
    metaDesktopPx,
    metaMobilePx,
    titleCutDesktop,
    titleCutMobile,
    metaCutDesktop,
    metaCutMobile,
    checks,
  };
}

export function autoFixTitleMeta({ title = '', meta = '', keyword = '' }) {
  const kw = keyword.trim();
  let nextTitle = title
    .replace(/\s+/g, ' ')
    .replace(/^(home\s*[-|:]\s*|welcome to\s+)/i, '')
    .replace(/[.!?]+$/, '')
    .trim();

  // Ensure keyword is included & near front without duplicating overlapping phrases
  if (kw) {
    const kwLower = kw.toLowerCase();
    const titleLower = nextTitle.toLowerCase();
    const overlapTitle = hasKeywordOverlap(nextTitle, kw);
    if (!nextTitle) {
      nextTitle = `${toTitleCase(kw)} | Official Overview`;
    } else if (!titleLower.includes(kwLower) && !overlapTitle) {
      nextTitle = `${toTitleCase(kw)} — ${nextTitle}`;
    } else if (titleLower.indexOf(kwLower) > 30 && nextTitle.length > 55) {
      const parts = nextTitle.split(/\s*[|\-—:]\s*/).filter(Boolean);
      const kwPartIndex = parts.findIndex((p) => p.toLowerCase().includes(kwLower));
      if (kwPartIndex > 0) {
        const [kwPart] = parts.splice(kwPartIndex, 1);
        nextTitle = [kwPart, ...parts].join(' — ');
      }
    }
  } else if (!nextTitle) {
    nextTitle = 'Your Clear Page Title With Main Benefit (50–60 Chars)';
  }

  // Trim title cleanly to fit <= 58 chars and <= 575px
  nextTitle = trimCleanlyForTitle(nextTitle, 58, DESKTOP_TITLE_MAX_PX - 10);

  // If title became very short (< 34 chars) and we have room, polish gently
  if (nextTitle.length < 34 && kw && !nextTitle.toLowerCase().includes('official') && !nextTitle.includes('|')) {
    const candidate = `${nextTitle} | Official Site`;
    if (candidate.length <= 58 && measureTextPx(candidate, '20px Arial, sans-serif') <= DESKTOP_TITLE_MAX_PX - 10) {
      nextTitle = candidate;
    }
  }

  // Fix Meta Description into 140–155 chars AND <= 900px
  let nextMeta = meta.replace(/\s+/g, ' ').trim();
  const wordCountMeta = nextMeta ? nextMeta.split(/\s+/).length : 0;

  if (!nextMeta) {
    nextMeta = kw
      ? `Discover ${kw} with clear overview details, key highlights, and direct access to official resources.`
      : 'Explore clear overview details, key highlights, and verified information directly on the official page.';
  } else if (wordCountMeta <= 7) {
    const cleanPhrase = nextMeta.replace(/[.!?]+$/, '');
    const titleParts = nextTitle.split(/\s*[|\-—:]\s*/).filter(Boolean);
    const nonKwPart = titleParts.find(
      (p) => !hasKeywordOverlap(p, kw) && !/^(official site|official portal|official overview|home|page|welcome)$/i.test(p)
    );
    const subject = nonKwPart || (kw ? toTitleCase(kw) : 'Discover more');
    nextMeta =
      kw && !hasKeywordOverlap(subject, kw)
        ? `${subject} for ${kw}: ${lowercaseFirst(cleanPhrase)} with clear overview details and official resources.`
        : `${capitalizeFirst(cleanPhrase)} — verified details, key highlights, and direct information on the page.`;
  } else if (
    kw &&
    !/^[A-Z]{2,}/.test(nextMeta) &&
    !nextMeta.toLowerCase().includes(kw.toLowerCase()) &&
    !hasKeywordOverlap(nextMeta, kw)
  ) {
    nextMeta = `${capitalizeFirst(kw)}: ${lowercaseFirst(nextMeta)}`;
  }

  if (nextMeta.length > 155 || measureTextPx(nextMeta, '14px Arial, sans-serif') > DESKTOP_META_MAX_PX - 20) {
    nextMeta = trimCleanlyToSentenceOrWord(nextMeta, 155, DESKTOP_META_MAX_PX - 20);
  } else if (nextMeta.length < 135) {
    const additions = [
      ' Explore key details and get started in minutes.',
      ' Built for clarity, trust, and fast results.',
    ];
    for (const add of additions) {
      const candidate = (/[.!?]$/.test(nextMeta) ? nextMeta : nextMeta + '.') + add;
      if (
        nextMeta.length < 138 &&
        candidate.length <= 155 &&
        measureTextPx(candidate, '14px Arial, sans-serif') <= DESKTOP_META_MAX_PX - 20
      ) {
        nextMeta = candidate;
      }
    }
  }

  return {
    title: nextTitle,
    meta: nextMeta,
  };
}

function trimCleanlyForTitle(text, maxChars, maxPx) {
  let result = text.trim();
  const fits = (str) =>
    str.length <= maxChars && measureTextPx(str, '20px Arial, sans-serif') <= maxPx;

  if (fits(result)) return result;

  // Try dropping trailing pipe/dash brand segments first
  const separators = [' | ', ' — ', ' - ', ' – ', ': '];
  for (const sep of separators) {
    if (result.includes(sep)) {
      const segments = result.split(sep);
      while (segments.length > 1 && !fits(segments.join(sep))) {
        segments.pop();
      }
      const joined = segments.join(sep).trim();
      if (fits(joined) && joined.length >= 25) return joined;
    }
  }

  // Otherwise trim by words without trailing stop words
  const words = result.split(' ');
  while (words.length > 3 && !fits(words.join(' '))) {
    words.pop();
  }
  while (
    words.length > 3 &&
    /^(and|or|for|with|in|of|the|a|an|to|&|\||—|-)$/i.test(words[words.length - 1])
  ) {
    words.pop();
  }
  return words.join(' ').replace(/[,:;\-|—]+$/, '').trim();
}

function trimCleanlyToSentenceOrWord(text, maxChars, maxPx = DESKTOP_META_MAX_PX - 20) {
  const fits = (str) =>
    str.length <= maxChars && measureTextPx(str, '14px Arial, sans-serif') <= maxPx;

  if (fits(text)) return text;

  let slice = text.slice(0, maxChars);
  while (slice.length > 60 && !fits(slice)) {
    const lastSpace = slice.lastIndexOf(' ');
    slice = lastSpace > 40 ? slice.slice(0, lastSpace) : slice.slice(0, slice.length - 4);
  }

  // Prefer ending at sentence boundary if reasonably long
  const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (lastPeriod >= 85) {
    return slice.slice(0, lastPeriod + 1).trim();
  }

  const trimmed = slice
    .replace(/[,;:\-–—]+$/, '')
    .replace(/(?:\s+(?:in|on|at|to|for|of|with|by|from|and|or|but|as|the|a|an|out|into|over|under|through|than|like|using|called|such|about|between|without))+$/i, '')
    .trim();
  const finalStr = /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
  if (fits(finalStr)) return finalStr;
  return trimmed;
}

// ---------------------------------------------------------------------------
// 3. Tool 2: Messy Draft to SEO Formatter Engine
// ---------------------------------------------------------------------------
function splitIntoSentences(text) {
  // Protect common abbreviations before splitting
  const protectedText = text
    .replace(/\b(e\.g|i\.e|etc|vs|Dr|Mr|Mrs|Ms|Prof|Inc|Ltd|St|approx|c)\./gi, '$1__DOT__')
    .replace(/\s+/g, ' ')
    .trim();

  const rawSentences = protectedText.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/);
  return rawSentences
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter(Boolean);
}

function parseStructuredDraft(rawText = '') {
  let cleanRaw = rawText.replace(/\r/g, '');
  for (let pass = 0; pass < 3; pass++) {
    cleanRaw = cleanRaw
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, ' $1 ');
  }
  const lines = cleanRaw.replace(/!\[\]|\[\]/g, '').split('\n');
  const sections = [];
  const proseParagraphs = [];
  const bulletFacts = [];
  let activeSection = null;
  let explicitH1 = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const h1Match = line.match(/^#\s+(.+)/);
    if (h1Match) {
      const h1Text = h1Match[1].trim();
      if (!explicitH1) explicitH1 = h1Text;
      continue;
    }

    const hSubMatch = line.match(/^#{2,3}\s+(.+)/);
    if (hSubMatch) {
      const level = line.startsWith('### ') ? 'h3' : 'h2';
      const secText = hSubMatch[1].trim();
      activeSection = { level, heading: secText, paragraphs: [], bullets: [] };
      sections.push(activeSection);
      continue;
    }

    const bulletMatch = line.match(/^(?:[-*•]|\d+\.)\s+(.+)/);
    if (bulletMatch) {
      const cleanBullet = bulletMatch[1].trim();
      if (cleanBullet.length >= 4) {
        bulletFacts.push(cleanBullet);
        if (activeSection) {
          activeSection.bullets.push(cleanBullet);
        }
      }
      continue;
    }

    proseParagraphs.push(line);
    if (activeSection) {
      activeSection.paragraphs.push(line);
    }
  }

  const normalizedProse = proseParagraphs
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`))
    .join(' ');
  const proseSentences = splitIntoSentences(normalizedProse);
  return {
    explicitH1,
    sections,
    proseParagraphs,
    proseSentences,
    bulletFacts: [...new Set(bulletFacts)],
  };
}

function extractHeadingFromSentence(sentence, fallbackIndex) {
  const cleaned = sentence
    .replace(/^(first|second|third|next|finally|lastly|additionally|also|however|moreover|in addition|to start|another key point is that|most importantly),?\s+/i, '')
    .replace(/[.!?]+$/, '')
    .trim();

  // If sentence is already a question, make a concise H2 question
  if (sentence.trim().endsWith('?') && cleaned.length <= 65) {
    return capitalizeFirst(cleaned) + '?';
  }

  const stopWords = new Set([
    'this', 'that', 'these', 'those', 'there', 'here', 'when', 'while', 'because',
    'which', 'really', 'actually', 'basically', 'simply', 'very', 'many', 'most',
  ]);
  const words = cleaned.split(/\s+/).filter((w, idx) => !(idx === 0 && stopWords.has(w.toLowerCase())));
  const slice = words.slice(0, 6).join(' ').replace(/[,:;]+$/, '');
  if (slice.length >= 10) {
    return toTitleCase(slice);
  }
  return `Key Point ${fallbackIndex}`;
}

function splitLongParagraph(text) {
  const sentences = splitIntoSentences(text);
  if (sentences.length <= 2 && text.split(/\s+/).length <= 60) {
    return [text];
  }
  const out = [];
  let current = [];
  let currentWords = 0;
  for (const sentence of sentences) {
    const sWords = sentence.split(/\s+/).length;
    if (current.length >= 2 || (current.length >= 1 && currentWords + sWords > 58)) {
      out.push(current.join(' '));
      current = [sentence];
      currentWords = sWords;
    } else {
      current.push(sentence);
      currentWords += sWords;
    }
  }
  if (current.length) out.push(current.join(' '));
  return out;
}

export function formatMessyDraft(rawText = '', keyword = '', pageContext = '') {
  const input = rawText.trim();
  const cleanKw = keyword.trim();
  const sectionMatch = pageContext.match(/Sections:\s*([^\n]+)/i);
  const extractedSections = sectionMatch
    ? sectionMatch[1].split('|').map((s) => s.trim()).filter(Boolean).slice(0, 4)
    : [];

  if (!input && extractedSections.length === 0) {
    return {
      blocks: [],
      markdown: '',
      html: '',
      stats: {
        wordCount: 0,
        paragraphCount: 0,
        headingCount: 0,
        keywordCount: 0,
        keywordDensity: 0,
        inH1: false,
        inFirstPara: false,
      },
      score: 0,
      checks: [
        {
          id: 'empty',
          passed: false,
          status: 'warn',
          label: 'Paste your raw draft on the left to format it',
          why: 'We will automatically split long walls of text into scannable paragraphs and suggest H1–H3 headings.',
        },
      ],
    };
  }

  const parsed = parseStructuredDraft(input);
  let blocks = [];

  if (parsed.sections.length > 0 || parsed.bulletFacts.length > 0) {
    // Rich structured draft (extracted from website headings/facts or user markdown)
    const firstSectionIdx = input.search(/^#{2,3}\s+/m);
    const introRaw = (firstSectionIdx > 0 ? input.slice(0, firstSectionIdx) : '')
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l && !/^#\s+/.test(l) && !/^(?:[-*•]|\d+\.)\s+/.test(l))
      .join(' ')
      .trim();

    let h1Text = parsed.explicitH1;
    if (!h1Text) {
      h1Text = cleanKw
        ? toTitleCase(cleanKw)
        : extractHeadingFromSentence(parsed.proseSentences[0] || 'Page Overview', 1);
    } else if (cleanKw && !hasKeywordOverlap(h1Text, cleanKw)) {
      h1Text = `${h1Text} — ${toTitleCase(cleanKw)}`;
    }

    blocks.push({ type: 'h1', text: h1Text });

    if (introRaw) {
      for (const p of splitLongParagraph(introRaw)) {
        blocks.push({ type: 'p', text: p });
      }
    } else if (parsed.sections.length === 0 && parsed.proseParagraphs.length) {
      for (const line of parsed.proseParagraphs) {
        for (const p of splitLongParagraph(line)) {
          blocks.push({ type: 'p', text: p });
        }
      }
    }

    // Add structured sections from website content
    if (parsed.sections.length > 0) {
      for (const sec of parsed.sections.slice(0, 6)) {
        blocks.push({ type: sec.level || 'h2', text: sec.heading });
        for (const para of sec.paragraphs.slice(0, 2)) {
          for (const p of splitLongParagraph(para)) {
            blocks.push({ type: 'p', text: p });
          }
        }
        if (sec.bullets.length > 0) {
          const highlightsText = sec.bullets
            .slice(0, 5)
            .map((b) => b.replace(/\.$/, ''))
            .join(' • ');
          blocks.push({ type: 'p', text: highlightsText });
        }
      }
    } else if (parsed.bulletFacts.length > 0) {
      blocks.push({ type: 'h2', text: cleanKw ? `Key Highlights on ${toTitleCase(cleanKw)}` : 'Key Highlights' });
      blocks.push({
        type: 'p',
        text: parsed.bulletFacts.slice(0, 5).map((b) => b.replace(/\.$/, '')).join(' • '),
      });
    }
  } else {
    // Plain prose draft fallback
    const rawLines = input
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    let candidateH1 = '';
    const bodyLines = [...rawLines];

    if (bodyLines.length > 1 && bodyLines[0].split(/\s+/).length <= 12 && !/[.!?]$/.test(bodyLines[0])) {
      candidateH1 = bodyLines.shift().replace(/^#+\s*/, '').trim();
    }

    const paragraphs = [];
    for (const line of bodyLines) {
      const cleanLine = line.replace(/^#+\s*/, '').trim();
      paragraphs.push(...splitLongParagraph(cleanLine));
    }

    if (!candidateH1) {
      candidateH1 = cleanKw
        ? toTitleCase(cleanKw)
        : extractHeadingFromSentence(paragraphs[0] || 'Page Overview', 1);
    } else if (cleanKw && !hasKeywordOverlap(candidateH1, cleanKw)) {
      candidateH1 = `${candidateH1} — ${toTitleCase(cleanKw)}`;
    }

    blocks.push({ type: 'h1', text: candidateH1 });

    if (paragraphs.length <= 1) {
      if (paragraphs[0]) blocks.push({ type: 'p', text: paragraphs[0] });
      if (extractedSections.length > 0) {
        extractedSections.forEach((sec) => {
          blocks.push({ type: 'h2', text: sec });
        });
      } else if (cleanKw) {
        blocks.push({ type: 'h2', text: `About ${toTitleCase(cleanKw)}` });
        blocks.push({ type: 'h3', text: 'Key Focus & Offerings' });
        blocks.push({ type: 'h2', text: 'Official Resources & Next Steps' });
      }
    } else {
      blocks.push({ type: 'p', text: paragraphs[0] });

      const remaining = paragraphs.slice(1);
      let h2Index = 1;
      let sinceLastH2 = 0;

      for (let i = 0; i < remaining.length; i++) {
        const para = remaining[i];
        const startsWithCue = /^(first|second|third|next|finally|lastly|why|how|what|when|tips|steps|benefits|common mistakes|in summary|conclusion)/i.test(
          para
        );
        const isLastShort = i === remaining.length - 1 && remaining.length >= 3;

        if (i === 0 || sinceLastH2 >= 2 || (startsWithCue && sinceLastH2 >= 1)) {
          let headingText = extractedSections[h2Index - 1] || extractHeadingFromSentence(para, h2Index);
          if (isLastShort && !extractedSections[h2Index - 1]) {
            headingText = cleanKw ? `Key Highlights on ${toTitleCase(cleanKw)}` : 'Key Highlights';
          }
          blocks.push({ type: 'h2', text: headingText });
          h2Index++;
          sinceLastH2 = 0;
        } else if (sinceLastH2 === 1 && remaining.length >= 4 && para.split(/\s+/).length >= 22) {
          blocks.push({ type: 'h3', text: extractHeadingFromSentence(para, h2Index) });
        }

        blocks.push({ type: 'p', text: para });
        sinceLastH2++;
      }
    }
  }

  // Generate Markdown and HTML
  const markdown = blocks
    .map((b) => {
      if (b.type === 'h1') return `# ${b.text}`;
      if (b.type === 'h2') return `## ${b.text}`;
      if (b.type === 'h3') return `### ${b.text}`;
      return b.text;
    })
    .join('\n\n');

  const html = blocks
    .map((b) => `<${b.type}>${escapeHtml(b.text)}</${b.type}>`)
    .join('\n');

  // Stats & Keyword Density
  const fullPlainText = blocks.map((b) => b.text).join(' ');
  const words = fullPlainText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const paragraphCount = blocks.filter((b) => b.type === 'p').length;
  const headingCount = blocks.filter((b) => b.type !== 'p').length;

  let keywordCount = 0;
  let keywordDensity = 0;
  let inH1 = false;
  let inFirstPara = false;

  if (cleanKw) {
    const escapedKw = escapeRegExp(cleanKw.toLowerCase());
    const regex = new RegExp(`\\b${escapedKw}\\b`, 'gi');
    const matches = fullPlainText.match(regex);
    keywordCount = matches ? matches.length : 0;
    const kwWords = cleanKw.split(/\s+/).filter(Boolean).length;
    keywordDensity = wordCount > 0 ? Number((((keywordCount * kwWords) / wordCount) * 100).toFixed(1)) : 0;
    const h1Block = blocks.find((b) => b.type === 'h1');
    const firstP = blocks.find((b) => b.type === 'p');
    inH1 = h1Block ? h1Block.text.toLowerCase().includes(cleanKw.toLowerCase()) : false;
    inFirstPara = firstP ? firstP.text.toLowerCase().includes(cleanKw.toLowerCase()) : false;
  }

  // Scoring (0-100)
  let score = 0;
  const checks = [];

  // Heading hierarchy (35 pts)
  const hasH1 = blocks.some((b) => b.type === 'h1');
  const hasH2 = blocks.some((b) => b.type === 'h2');
  if (hasH1 && hasH2) {
    score += 35;
    checks.push({
      id: 'headings',
      passed: true,
      status: 'pass',
      label: `Clean H1–H3 structure (${headingCount} headings added)`,
      why: 'Headings act like chapter titles. Both Google and busy readers scan H1 and H2 tags first to understand your page.',
    });
  } else {
    score += 20;
    checks.push({
      id: 'headings',
      passed: false,
      status: 'warn',
      label: 'Add more text so we can break it into H2 sub-sections',
      why: 'Posts with at least 2–3 subheadings keep visitors reading longer, which signals quality to Google.',
    });
  }

  // Scannable paragraphs (30 pts)
  const avgParaWords = paragraphCount > 0 ? Math.round(wordCount / paragraphCount) : 0;
  if (avgParaWords <= 65 && paragraphCount >= 2) {
    score += 30;
    checks.push({
      id: 'scannable',
      passed: true,
      status: 'pass',
      label: `Easy-to-read paragraphs (~${avgParaWords} words avg)`,
      why: 'Walls of text make mobile visitors hit the Back button. Short 2–3 sentence paragraphs boost engagement.',
    });
  } else {
    score += 18;
    checks.push({
      id: 'scannable',
      passed: false,
      status: 'warn',
      label: `Paragraphs average ${avgParaWords} words`,
      why: 'Splitting dense blocks into shorter chunks makes your content look crisp on phones.',
    });
  }

  // Keyword density (35 pts)
  if (!cleanKw) {
    score += 20;
    checks.push({
      id: 'kw-density',
      passed: false,
      status: 'warn',
      label: 'Add a Target Keyword to check density',
      why: 'Aim for your main keyword to appear naturally 0.8%–2.5% of the time—enough to be clear without sounding spammy.',
    });
  } else {
    if (keywordDensity >= 0.6 && keywordDensity <= 2.8) {
      score += 25;
      checks.push({
        id: 'kw-density',
        passed: true,
        status: 'pass',
        label: `Healthy keyword density (${keywordDensity}% • ${keywordCount} uses)`,
        why: 'Staying between ~0.8% and 2.5% tells Google your topic clearly without triggering keyword-stuffing penalties.',
      });
    } else if (keywordDensity > 2.8) {
      score += 12;
      checks.push({
        id: 'kw-density',
        passed: false,
        status: 'error',
        label: `Keyword appears too often (${keywordDensity}%)`,
        why: 'Repeating the exact phrase too many times feels unnatural. Swap a few repeats for plain synonyms.',
      });
    } else {
      score += 12;
      checks.push({
        id: 'kw-density',
        passed: false,
        status: 'warn',
        label: `Low keyword usage (${keywordDensity}% • ${keywordCount} uses)`,
        why: 'Try mentioning your target phrase naturally in the opening paragraph and one subheading.',
      });
    }

    if (inH1 && inFirstPara) {
      score += 10;
      checks.push({
        id: 'kw-placement',
        passed: true,
        status: 'pass',
        label: 'Keyword found in H1 title & opening paragraph',
        why: 'Confirming your topic in the main title and intro reassures readers they clicked the right result.',
      });
    } else {
      score += inH1 || inFirstPara ? 6 : 0;
      checks.push({
        id: 'kw-placement',
        passed: false,
        status: 'warn',
        label: inFirstPara
          ? 'Keyword is in intro, missing from original draft'
          : `Mention "${cleanKw}" naturally in your opening paragraph`,
        why: 'Google checks your opening sentences first to verify the page matches what the user searched.',
      });
    }
  }

  return {
    blocks,
    markdown,
    html,
    stats: {
      wordCount,
      paragraphCount,
      headingCount,
      keywordCount,
      keywordDensity,
      inH1,
      inFirstPara,
    },
    score: Math.min(100, Math.max(0, Math.round(score))),
    checks,
  };
}

// ---------------------------------------------------------------------------
// 4. Tool 3: AI Fluff Stripper (De-Robotizer) Engine
// ---------------------------------------------------------------------------
export const AI_FLUFF_RULES = [
  {
    phrase: "in today's fast-paced world",
    replacement: 'today',
    category: 'Intro Cliché',
    reason: 'The #1 most overused AI opener—skip straight to what matters to the reader.',
  },
  {
    phrase: "in today's digital landscape",
    replacement: 'online today',
    category: 'Intro Cliché',
    reason: 'Vague filler that makes articles sound copy-pasted from a generic bot.',
  },
  {
    phrase: "in today's competitive market",
    replacement: 'right now',
    category: 'Intro Cliché',
    reason: 'Generic business cliché; naming your specific customer problem builds more trust.',
  },
  {
    phrase: "in an era where",
    replacement: 'today, when',
    category: 'Intro Cliché',
    reason: 'Overly dramatic phrasing; simple words keep readers hooked.',
  },
  {
    phrase: 'navigating the complexities of',
    replacement: 'handling',
    category: 'Robotic Filler',
    reason: 'Turns a 1-word action into 4 heavy words.',
  },
  {
    phrase: 'it is important to note that',
    replacement: 'note that',
    category: 'Filler Phrase',
    reason: 'Throat-clearing filler—just state the important fact directly.',
  },
  {
    phrase: "it's worth noting that",
    replacement: 'keep in mind that',
    category: 'Filler Phrase',
    reason: 'Cuts unnecessary wordiness so mobile readers scan faster.',
  },
  {
    phrase: 'at the end of the day',
    replacement: 'ultimately',
    category: 'Filler Cliché',
    reason: 'Overused cliché that adds words without adding meaning.',
  },
  {
    phrase: 'unlock the full potential of',
    replacement: 'get more from',
    category: 'AI Buzzword',
    reason: 'Classic hype language; clear benefit statements convert better.',
  },
  {
    phrase: 'unlock the power of',
    replacement: 'use',
    category: 'AI Buzzword',
    reason: 'Sounds like a robot ad; plain verbs feel authentic and trustworthy.',
  },
  {
    phrase: 'embark on a journey',
    replacement: 'start',
    category: 'Overused Metaphor',
    reason: 'Small business customers want clear steps, not a metaphorical journey.',
  },
  {
    phrase: 'is a testament to',
    replacement: 'shows',
    category: 'Robotic Phrasing',
    reason: '"Shows" or "proves" reads like a real person talking.',
  },
  {
    phrase: 'testament to',
    replacement: 'proof of',
    category: 'Robotic Phrasing',
    reason: 'Overly formal AI favorite; plain English sounds more honest.',
  },
  {
    phrase: 'delve deeper into',
    replacement: 'explore',
    category: 'AI Signature',
    reason: '"Delve" is one of the strongest giveaways of unedited AI text.',
  },
  {
    phrase: 'delve into',
    replacement: 'look at',
    category: 'AI Signature',
    reason: 'Everyday people say "look at" or "cover", never "delve into".',
  },
  {
    phrase: 'rich tapestry',
    replacement: 'mix',
    category: 'Overused Metaphor',
    reason: 'Classic AI metaphor that feels unnatural in practical blogs and bios.',
  },
  {
    phrase: 'tapestry of',
    replacement: 'blend of',
    category: 'Overused Metaphor',
    reason: 'Poetic AI cliché that obscures simple, direct meaning.',
  },
  {
    phrase: 'a true game-changer',
    replacement: 'genuinely helpful',
    category: 'Hype Buzzword',
    reason: 'Overused hype makes readers skeptical; specific benefits build credibility.',
  },
  {
    phrase: 'game-changer',
    replacement: 'big upgrade',
    category: 'Hype Buzzword',
    reason: 'Empty buzzword—show the concrete result instead.',
  },
  {
    phrase: 'game changer',
    replacement: 'big upgrade',
    category: 'Hype Buzzword',
    reason: 'Empty buzzword—show the concrete result instead.',
  },
  {
    phrase: 'cutting-edge',
    replacement: 'modern',
    category: 'Hype Buzzword',
    reason: 'Overused corporate jargon; "modern" or naming the actual feature is clearer.',
  },
  {
    phrase: 'state-of-the-art',
    replacement: 'up-to-date',
    category: 'Hype Buzzword',
    reason: 'Generic claim; readers prefer concrete details.',
  },
  {
    phrase: 'revolutionize',
    replacement: 'improve',
    category: 'Hype Buzzword',
    reason: 'Exaggerated verb that triggers reader skepticism.',
  },
  {
    phrase: 'elevate your',
    replacement: 'improve your',
    category: 'AI Buzzword',
    reason: 'Top AI marketing cliché; simple words connect faster.',
  },
  {
    phrase: 'unleash your',
    replacement: 'build your',
    category: 'AI Buzzword',
    reason: 'Overdramatic phrasing; practical language earns more clicks.',
  },
  {
    phrase: 'unleash',
    replacement: 'use',
    category: 'AI Buzzword',
    reason: 'Sounds robotic—use concrete action words.',
  },
  {
    phrase: 'seamlessly integrate',
    replacement: 'work smoothly',
    category: 'AI Buzzword',
    reason: '"Seamlessly" appears far too often in generic AI copy.',
  },
  {
    phrase: 'seamlessly',
    replacement: 'smoothly',
    category: 'AI Buzzword',
    reason: 'Frequent AI adverb; "smoothly" or "easily" sounds natural.',
  },
  {
    phrase: 'ever-evolving',
    replacement: 'changing',
    category: 'AI Filler',
    reason: 'Puffed-up phrasing that slows down reading.',
  },
  {
    phrase: 'fast-paced',
    replacement: 'busy',
    category: 'AI Filler',
    reason: 'Overused adjective; keep descriptions grounded.',
  },
  {
    phrase: 'paradigm shift',
    replacement: 'big change',
    category: 'Corporate Jargon',
    reason: 'Heavy corporate jargon turns away everyday readers.',
  },
  {
    phrase: 'holistic approach',
    replacement: 'complete plan',
    category: 'Corporate Jargon',
    reason: 'Vague buzzphrase—plain terms are easier to understand.',
  },
  {
    phrase: 'leverage',
    replacement: 'use',
    category: 'Corporate Jargon',
    reason: '"Use" is shorter, clearer, and 100% human.',
  },
  {
    phrase: 'utilize',
    replacement: 'use',
    category: 'Corporate Jargon',
    reason: 'Unnecessarily complex word for "use".',
  },
  {
    phrase: 'comprehensive guide',
    replacement: 'practical guide',
    category: 'AI Cliché',
    reason: 'Every AI blog calls itself "comprehensive"; "practical" sounds real.',
  },
  {
    phrase: 'look no further',
    replacement: 'you are in the right place',
    category: 'Sales Cliché',
    reason: 'Old infomercial cliché that feels automated.',
  },
  {
    phrase: 'in conclusion',
    replacement: 'to wrap up',
    category: 'Essay Transition',
    reason: 'Sounds like a school essay instead of helpful web content.',
  },
  {
    phrase: 'furthermore,',
    replacement: 'also,',
    category: 'Robotic Transition',
    reason: 'Stiff essay transition; conversational transitions read better online.',
  },
  {
    phrase: 'moreover,',
    replacement: 'plus,',
    category: 'Robotic Transition',
    reason: 'Formal filler word rarely used in natural speech.',
  },
  {
    phrase: 'foster',
    replacement: 'build',
    category: 'AI Verb',
    reason: '"Build" or "encourage" feels warmer and clearer.',
  },
  {
    phrase: 'underscore',
    replacement: 'highlight',
    category: 'AI Verb',
    reason: 'Formal AI favorite; everyday words read faster.',
  },
  {
    phrase: 'spearhead',
    replacement: 'lead',
    category: 'Corporate Jargon',
    reason: 'Direct verbs keep sentences crisp.',
  },
  {
    phrase: 'beacon of',
    replacement: 'example of',
    category: 'Overused Metaphor',
    reason: 'Melodramatic AI phrasing.',
  },
  {
    phrase: 'bustling',
    replacement: 'busy',
    category: 'AI Adjective',
    reason: 'Classic AI local-description cliché.',
  },
  {
    phrase: 'boasts',
    replacement: 'offers',
    category: 'AI Verb',
    reason: 'People say "has" or "offers", rarely "boasts".',
  },
  {
    phrase: 'realm of',
    replacement: 'world of',
    category: 'AI Cliché',
    reason: 'Overly theatrical AI phrasing.',
  },
  {
    phrase: 'myriad of',
    replacement: 'many',
    category: 'AI Filler',
    reason: 'Simple words like "many" or "dozens of" sound authentic.',
  },
  {
    phrase: 'synergy',
    replacement: 'teamwork',
    category: 'Corporate Jargon',
    reason: 'Classic corporate buzzword that readers tune out.',
  },
];

export function analyzeAiFluff(text = '') {
  const clean = text;
  if (!clean.trim()) {
    return {
      matches: [],
      humanScore: 0,
      seoScore: 0,
      wordCount: 0,
      avgSentenceLength: 0,
      cleanedText: '',
      checks: [
        {
          id: 'empty',
          passed: false,
          status: 'warn',
          label: 'Paste text to scan for robotic AI clichés',
          why: 'Google rewards clear, human-sounding writing and filters out repetitive generic filler.',
        },
      ],
    };
  }

  // Sort longest first so compound phrases take precedence
  const sortedRules = [...AI_FLUFF_RULES].sort((a, b) => b.phrase.length - a.phrase.length);
  const occupied = [];
  const matches = [];

  for (const rule of sortedRules) {
    const regex = new RegExp(`\\b${escapeRegExp(rule.phrase)}\\b`, 'gi');
    let m;
    while ((m = regex.exec(clean)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const overlaps = occupied.some((r) => !(end <= r.start || start >= r.end));
      if (!overlaps) {
        occupied.push({ start, end });
        matches.push({
          id: `${start}-${end}`,
          start,
          end,
          matchedText: m[0],
          phrase: rule.phrase,
          replacement: matchCaseReplacement(m[0], rule.replacement),
          category: rule.category,
          reason: rule.reason,
        });
      }
    }
  }

  matches.sort((a, b) => a.start - b.start);

  const words = clean.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentences = splitIntoSentences(clean);
  const avgSentenceLength = sentences.length > 0 ? Math.round(wordCount / sentences.length) : wordCount;

  // Compute Human Score (0-100)
  // Penalty per cliché scales with density + raw count
  const fluffDensity = wordCount > 0 ? (matches.length / wordCount) * 100 : 0;
  let humanScore = 100;
  humanScore -= Math.min(55, matches.length * 9 + fluffDensity * 4.5);
  if (avgSentenceLength > 26) {
    humanScore -= Math.min(18, (avgSentenceLength - 26) * 1.5);
  }
  if (wordCount < 15 && matches.length > 0) {
    humanScore -= 10;
  }
  humanScore = Math.max(8, Math.min(100, Math.round(humanScore)));

  // SEO Score combines human authenticity + readability
  let seoScore = Math.round(humanScore * 0.78 + (avgSentenceLength <= 22 ? 22 : 12));
  seoScore = Math.max(10, Math.min(100, seoScore));

  const cleanedText = applyFluffFixes(clean, matches);

  const checks = [];
  if (matches.length === 0) {
    checks.push({
      id: 'fluff-free',
      passed: true,
      status: 'pass',
      label: 'Zero robotic AI clichés detected',
      why: 'Direct, authentic language keeps visitors engaged and aligns with Google’s Helpful Content guidelines.',
    });
  } else {
    checks.push({
      id: 'fluff-found',
      passed: false,
      status: matches.length >= 4 ? 'error' : 'warn',
      label: `Found ${matches.length} robotic AI ${matches.length === 1 ? 'phrase' : 'phrases'}`,
      why: 'Readers instantly spot phrases like "delve into" or "game-changer" and trust the page less. Swapping them for direct words makes your writing feel genuine.',
    });
  }

  if (avgSentenceLength <= 22) {
    checks.push({
      id: 'readability',
      passed: true,
      status: 'pass',
      label: `Crisp sentence length (${avgSentenceLength} words avg)`,
      why: 'Short, punchy sentences read effortlessly on phones and lower bounce rates.',
    });
  } else {
    checks.push({
      id: 'readability',
      passed: false,
      status: 'warn',
      label: `Long average sentences (${avgSentenceLength} words)`,
      why: 'Try splitting sentences over 25 words into two shorter thoughts for easier scanning.',
    });
  }

  return {
    matches,
    humanScore,
    seoScore,
    wordCount,
    avgSentenceLength,
    cleanedText,
    checks,
  };
}

export function applyFluffFixes(text, matches) {
  if (!matches || matches.length === 0) return text;
  let result = '';
  let cursor = 0;
  for (const m of matches) {
    result += text.slice(cursor, m.start) + m.replacement;
    cursor = m.end;
  }
  result += text.slice(cursor);

  // Clean double spaces & awkward comma spacing after replacement
  return result
    .replace(/ +([,.!?;:])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function matchCaseReplacement(original, replacement) {
  if (!original || !replacement) return replacement;
  if (original === original.toUpperCase()) return replacement.toUpperCase();
  if (original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

// ---------------------------------------------------------------------------
// 5. Tool 4: Local Business FAQ & Bio Generator Engine
// ---------------------------------------------------------------------------
export const LOCAL_CATEGORIES = [
  'Bakery & Cafe',
  'Hair & Beauty Salon',
  'Dental & Medical Clinic',
  'Plumbing & Home Services',
  'Fitness & Yoga Studio',
  'Auto Repair & Detailing',
  'Restaurant & Catering',
  'Retail & Boutique Shop',
  'Tutoring & Coaching',
  'Local Service Business',
];

const CATEGORY_HINTS = {
  'Bakery & Cafe': {
    audience: 'locals, families, and coffee lovers',
    action: 'stop by for fresh batches or pre-order custom orders',
    q1: 'Do you take custom orders or advance pre-orders?',
    a1Suffix: 'We recommend ordering 48 hours ahead for custom requests, while daily favorites are available fresh in-store.',
    q4: 'Do you offer dietary-friendly or fresh daily options?',
    a4Suffix: 'Everything is made fresh in small batches, and our team is happy to share ingredient details at the counter.',
  },
  'Hair & Beauty Salon': {
    audience: 'clients looking for personalized care',
    action: 'book an appointment online or by phone',
    q1: 'Do I need an appointment, or do you accept walk-ins?',
    a1Suffix: 'Appointments are recommended to guarantee your preferred time slot, though we welcome walk-ins whenever a stylist is open.',
    q4: 'How should I prepare or pick the right service?',
    a4Suffix: 'Every visit starts with a quick consultation so we match the treatment to your style, hair type, and routine.',
  },
  'Dental & Medical Clinic': {
    audience: 'patients and families',
    action: 'schedule a comfortable visit with our team',
    q1: 'Are you accepting new patients and walk-in urgent visits?',
    a1Suffix: 'Yes, we welcome new patients and reserve daily slots for urgent care whenever possible.',
    q4: 'What should I bring to my first appointment?',
    a4Suffix: 'Please bring a photo ID, any recent records or insurance details, and arrive 10 minutes early for quick check-in.',
  },
  'Plumbing & Home Services': {
    audience: 'homeowners and local property managers',
    action: 'request a fast, upfront estimate',
    q1: 'Do you offer upfront pricing before starting work?',
    a1Suffix: 'Yes—we inspect the issue first and give you a clear, upfront quote with no surprise fees.',
    q4: 'Do you handle same-day or urgent service calls?',
    a4Suffix: 'We prioritize urgent home repairs and offer flexible scheduling across surrounding neighborhoods.',
  },
  'Fitness & Yoga Studio': {
    audience: 'beginners and experienced members',
    action: 'book an intro session or drop-in class',
    q1: 'Are your classes friendly for complete beginners?',
    a1Suffix: 'Absolutely. Our instructors offer easy modifications so first-timers feel comfortable from day one.',
    q4: 'What should I bring to my first class?',
    a4Suffix: 'Just wear comfortable clothes and bring a water bottle—we provide the rest or can advise when you book.',
  },
  'Auto Repair & Detailing': {
    audience: 'local drivers who want honest service',
    action: 'book an inspection or drop by for an estimate',
    q1: 'Will I get an estimate before any work is done?',
    a1Suffix: 'Always. We walk you through what your vehicle needs and get your approval before starting any service.',
    q4: 'How long do standard appointments usually take?',
    a4Suffix: 'Most routine services are completed the same day, and we keep you updated by text or phone.',
  },
  'Restaurant & Catering': {
    audience: 'diners, families, and event hosts',
    action: 'dine in, order takeout, or book catering',
    q1: 'Do you offer takeout, dine-in, and group catering?',
    a1Suffix: 'Yes, you can enjoy dine-in seating, quick pickup, or custom catering trays for local events.',
    q4: 'Can you accommodate dietary preferences or group sizes?',
    a4Suffix: 'Let our team know about allergies or group needs when ordering and we will gladly tailor options for your table.',
  },
  'Retail & Boutique Shop': {
    audience: 'local shoppers and gift buyers',
    action: 'visit our shop or ask about current stock',
    q1: 'Can I check product availability or hold an item before visiting?',
    a1Suffix: 'Yes, give us a quick call or message and we can check stock or set an item aside for same-day pickup.',
    q4: 'Do you offer gift recommendations or exchanges?',
    a4Suffix: 'Our staff loves helping shoppers pick the right fit or gift, and we offer straightforward local exchanges.',
  },
  'Tutoring & Coaching': {
    audience: 'students, parents, and learners',
    action: 'schedule a quick intro assessment',
    q1: 'How do you tailor sessions for each student?',
    a1Suffix: 'We start by identifying current strengths and goals so every session focuses on what makes the biggest difference.',
    q4: 'Do you offer both in-person and flexible scheduling?',
    a4Suffix: 'Yes, we work around busy family schedules and offer consistent weekly slots.',
  },
  'Local Service Business': {
    audience: 'local residents and businesses',
    action: 'reach out for friendly, reliable service',
    q1: 'How do I book or request a quote?',
    a1Suffix: 'Simply contact us by phone or message with what you need, and we will share clear pricing and availability.',
    q4: 'What areas do you serve?',
    a4Suffix: 'We proudly serve customers across the local community and nearby neighborhoods.',
  },
};

export function generateLocalSeoKit({
  businessName = '',
  category = 'Bakery & Cafe',
  city = '',
  servicesText = '',
  highlight = '',
}) {
  const name = businessName.trim();
  const loc = city.trim();
  const cat = category.trim() || 'Local Business';
  const services = servicesText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  const extra = highlight.trim();

  if (!name || !loc || services.length === 0) {
    return {
      bio: '',
      faqs: [],
      plainOutput: '',
      jsonLd: '',
      score: 0,
      checks: [
        {
          id: 'inputs',
          passed: false,
          status: 'warn',
          label: 'Enter Business Name, City, and 2–3 services to generate',
          why: 'Google Maps ranks businesses higher when your description clearly names what you do, where you are, and your core services.',
        },
      ],
    };
  }

  const hint = CATEGORY_HINTS[cat] || CATEGORY_HINTS['Local Service Business'];
  const serviceListNatural =
    services.length === 1
      ? services[0]
      : services.length === 2
        ? `${services[0]} and ${services[1]}`
        : `${services.slice(0, -1).join(', ')}, and ${services[services.length - 1]}`;

  const shortCat = cat.replace(/ & .*$/, '').toLowerCase();
  const highlightSentence = extra
    ? ` ${capitalizeFirst(extra.replace(/\.+$/, ''))}.`
    : ` Known for friendly service, honest pricing, and consistent local quality.`;

  let bio = `${name} is a trusted ${shortCat} in ${loc}, proudly serving ${hint.audience} with ${serviceListNatural}.${highlightSentence} Whether you are a first-time visitor or a regular neighbor in ${loc}, our team makes it easy to ${hint.action}. Visit us in ${loc} or reach out today for current availability, pricing, and personalized recommendations.`;

  // Keep Google Business Profile bio comfortably under 750 chars (ideal 420–680)
  if (bio.length > 720) {
    bio = trimCleanlyToSentenceOrWord(bio, 720);
  }

  const primaryService = services[0];
  const secondaryService = services[1] || services[0];

  const faqs = [
    {
      q: `What services does ${name} offer in ${loc}?`,
      a: `${name} specializes in ${serviceListNatural} for customers in and around ${loc}.${extra ? ` ${capitalizeFirst(extra.replace(/\.+$/, ''))}.` : ''}`,
    },
    {
      q: hint.q1,
      a: `${hint.a1Suffix} Contact ${name} in ${loc} to check today’s openings for ${primaryService}.`,
    },
    {
      q: `How much does ${primaryService} cost at ${name}?`,
      a: `Pricing depends on your exact request, and we always aim for clear, fair local rates. Reach out to ${name} in ${loc} for a quick quote on ${primaryService} or ${secondaryService}.`,
    },
    {
      q: `Where in ${loc} are you located, and do you serve nearby areas?`,
      a: `We are conveniently located in ${loc} and regularly serve customers from nearby neighborhoods. Check our Google Maps pin for directions and parking details.`,
    },
    {
      q: hint.q4,
      a: `${hint.a4Suffix}`,
    },
  ];

  const plainOutput = [
    `GOOGLE BUSINESS PROFILE DESCRIPTION (${bio.length}/750 chars)`,
    bio,
    '',
    '5 READY-TO-PASTE CUSTOMER FAQs',
    ...faqs.flatMap((f, i) => [`Q${i + 1}: ${f.q}`, `A: ${f.a}`, '']),
  ].join('\n');

  const jsonLd = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    },
    null,
    2
  );

  // Rule-Based Score
  const evalResult = evaluateLocalKit({ bio, faqs, name, loc, services });

  return {
    bio,
    faqs,
    plainOutput,
    jsonLd,
    ...evalResult,
  };
}

export function evaluateLocalKit({ bio, faqs, name, loc, services }) {
  let score = 0;
  const checks = [];

  const bioLen = bio.length;
  if (bioLen >= 350 && bioLen <= 750) {
    score += 35;
    checks.push({
      id: 'gbp-len',
      passed: true,
      status: 'pass',
      label: `Fits Google Business Profile limit (${bioLen}/750 chars)`,
      why: 'Google cuts off descriptions after 750 characters. Putting your main services in the first 250 characters ensures mobile searchers see them immediately.',
    });
  } else if (bioLen > 750) {
    score += 18;
    checks.push({
      id: 'gbp-len',
      passed: false,
      status: 'error',
      label: `Bio exceeds Google's 750-char limit (${bioLen} chars)`,
      why: 'Google Business Profile rejects or truncates text past 750 characters.',
    });
  } else {
    score += 20;
    checks.push({
      id: 'gbp-len',
      passed: false,
      status: 'warn',
      label: `Bio could be richer (${bioLen}/750 chars)`,
      why: 'Using 400–650 characters helps you naturally include more local services customers search for.',
    });
  }

  const bioLower = bio.toLowerCase();
  const hasName = name ? bioLower.includes(name.toLowerCase()) : true;
  const hasCity = bioLower.includes(loc.toLowerCase());
  const servicesCovered = services.filter((s) => bioLower.includes(s.toLowerCase())).length;

  if (hasCity && hasName) {
    score += 25;
    checks.push({
      id: 'local-city',
      passed: true,
      status: 'pass',
      label: `Includes "${name}" & "${loc}" for local map searches`,
      why: 'Mentioning your business name and city naturally helps Google connect your profile to "near me" and city-based searches.',
    });
  } else {
    score += 12;
    checks.push({
      id: 'local-city',
      passed: false,
      status: 'warn',
      label: `Ensure both business name and "${loc}" appear in your bio`,
      why: 'Mentioning your business name and city naturally helps Google connect your profile to local map searches.',
    });
  }

  if (servicesCovered >= Math.min(2, services.length)) {
    score += 25;
    checks.push({
      id: 'services',
      passed: true,
      status: 'pass',
      label: `Covers ${servicesCovered}/${services.length} key services naturally`,
      why: 'People search for specific services (not just your shop name). Naming them clearly brings in ready-to-buy local visitors.',
    });
  } else {
    score += 12;
    checks.push({
      id: 'services',
      passed: false,
      status: 'warn',
      label: `Only ${servicesCovered}/${services.length} services included`,
      why: 'Add 2–3 core services so Google understands exactly what you offer.',
    });
  }

  if (faqs.length >= 5) {
    score += 15;
    checks.push({
      id: 'faqs',
      passed: true,
      status: 'pass',
      label: '5 customer-focused FAQs ready for Google & your website',
      why: 'Answering real questions before customers call builds trust and can earn FAQ rich results in Google Search.',
    });
  }

  return {
    score: Math.min(100, Math.round(score)),
    checks,
  };
}

// ---------------------------------------------------------------------------
// 6. Unified "Publish & Pray" Optimizer (All 3 Output Tabs in 1 Click)
// ---------------------------------------------------------------------------
function parseContextSignals(pageContext = '') {
  const secMatch = pageContext.match(/Sections:\s*([^\n]+)/i);
  const wikiMatch = pageContext.match(/Verified Summary:\s*([^\n]+)/i);
  const excerptMatch = pageContext.match(/Excerpt:\s*([^\n]+)/i);
  const factsMatch = pageContext.match(/Key Facts:\s*([^\n]+)/i);
  const extractedFaqs = [];
  for (const line of pageContext.split('\n')) {
    const m = line.match(/^FAQ:\s*(.+?)\s*=>\s*(.+)$/i);
    if (m) {
      extractedFaqs.push({ q: m[1].trim(), a: m[2].trim() });
    }
  }
  return {
    sections: secMatch
      ? secMatch[1].split('|').map((s) => s.trim()).filter(Boolean).slice(0, 6)
      : [],
    wikiSummary: wikiMatch ? wikiMatch[1].trim() : '',
    excerpt: excerptMatch ? excerptMatch[1].trim() : '',
    keyFacts: factsMatch
      ? factsMatch[1].split('|').map((s) => s.trim()).filter(Boolean).slice(0, 6)
      : [],
    extractedFaqs: extractedFaqs.slice(0, 4),
  };
}

export function generateFaqsFromDraft({
  title = '',
  rawDraft = '',
  keyword = '',
  url = '',
  pageContext = '',
}) {
  const cleanDraft = rawDraft.trim();
  const parsedDraft = parseStructuredDraft(cleanDraft);
  const brand = capitalizeFirst(extractBrandLabel(url, title));
  const rawTopic = keyword.trim() || title.split(/[|\-—:]/)[0]?.trim() || brand;
  const entityName =
    brand && brand.length >= 2 && brand !== 'This pick'
      ? brand
      : toTitleCase(rawTopic);

  const sentences = parsedDraft.proseSentences;
  const ctx = parseContextSignals(pageContext);
  const allSections = [
    ...new Set([
      ...parsedDraft.sections
        .map((s) => s.heading)
        .filter((h) => !/^(overview|key facts)$/i.test(h)),
      ...ctx.sections,
    ]),
  ];
  const allText = `${title} ${keyword} ${cleanDraft} ${pageContext} ${url}`;
  const domain = detectDomainProfile(allText);
  const cleanUrl = url.trim() || 'the official website';

  // If the page already includes structured FAQPage data, start with those authentic Q&As
  if (ctx.extractedFaqs.length >= 3) {
    return ctx.extractedFaqs.slice(0, 4);
  }

  // Q1: Core factual summary
  const overviewAnswer =
    sentences.slice(0, 2).join(' ') ||
    ctx.wikiSummary ||
    ctx.excerpt ||
    `${entityName} focuses on ${rawTopic}—visit the official page for complete details.`;

  // Q2: Grounded in real extracted sections / bullets / facts from the website
  let q2 = `What does ${entityName} offer?`;
  let a2 = '';

  const substantiveSection = parsedDraft.sections.find(
    (s) =>
      !/^(overview|key facts)$/i.test(s.heading) &&
      (s.paragraphs.length > 0 || s.bullets.length > 0)
  );
  const factLine =
    parsedDraft.bulletFacts.length >= 2
      ? `${parsedDraft.bulletFacts.slice(0, 3).map((b) => b.replace(/\.$/, '')).join('; ')}.`
      : '';
  const extraSentence = sentences[2] || sentences[1] || ctx.excerpt || ctx.wikiSummary;

  if (substantiveSection) {
    const secBody =
      substantiveSection.paragraphs[0] ||
      substantiveSection.bullets.slice(0, 3).map((b) => b.replace(/\.$/, '')).join('; ') + '.';
    q2 = `What does ${entityName} cover under ${substantiveSection.heading}?`;
    a2 = secBody;
  } else if (domain.id === 'institution') {
    q2 = `What academic focus and key details stand out for ${entityName}?`;
    const parts = [
      allSections.length ? `${entityName} covers ${allSections.slice(0, 3).join(', ')}.` : '',
      factLine,
      !allSections.length && !factLine ? extraSentence : '',
    ].filter(Boolean);
    a2 =
      parts.join(' ') ||
      `${entityName} centers on ${rawTopic}, with official departments, programs, and admissions details published on its website.`;
  } else if (domain.id === 'food') {
    q2 = `What specialties is ${entityName} known for?`;
    a2 = factLine || extraSentence || `${entityName} focuses on fresh ${rawTopic}.`;
  } else if (domain.id === 'localService') {
    q2 = `What services are available at ${entityName}?`;
    a2 = factLine || extraSentence || `${entityName} offers ${rawTopic} services.`;
  } else if (domain.id === 'software') {
    q2 = `What key features and capabilities does ${entityName} provide?`;
    a2 =
      [allSections.length ? `Key areas include ${allSections.slice(0, 3).join(', ')}.` : '', factLine, extraSentence]
        .filter(Boolean)
        .slice(0, 2)
        .join(' ') || `${entityName} provides ${rawTopic} capabilities designed around a straightforward workflow.`;
  } else {
    q2 = `What key details are highlighted on ${entityName}?`;
    a2 =
      [allSections.length ? `The page highlights ${allSections.slice(0, 3).join(', ')}.` : '', factLine, extraSentence]
        .filter(Boolean)
        .slice(0, 2)
        .join(' ') || `${entityName} highlights ${rawTopic} with practical details for visitors.`;
  }

  // Q3: Key facts or Official verification source
  const sectionsHint = allSections.length
    ? ` (including ${allSections.slice(0, 2).join(' and ')})`
    : '';
  const q3 =
    domain.id === 'institution'
      ? `Where can I find official admissions, research, and campus details for ${entityName}?`
      : `Where can I explore full details and updates for ${entityName}?`;
  const a3 = `Verified details${sectionsHint} are published directly on ${cleanUrl}.`;

  const faqs = [
    ...ctx.extractedFaqs,
    { q: `What is ${entityName} known for?`, a: overviewAnswer },
    { q: q2, a: a2 },
    { q: q3, a: a3 },
  ];

  // Add a 4th distinct FAQ if we have additional facts or sentences not already used
  if (parsedDraft.bulletFacts.length >= 2 && !factLine && substantiveSection) {
    faqs.push({
      q: `What are the key facts about ${entityName}?`,
      a: parsedDraft.bulletFacts.slice(0, 4).map((b) => b.replace(/\.$/, '')).join(' • ') + '.',
    });
  } else if (sentences.length >= 3 && !a2.includes(sentences[sentences.length - 1])) {
    faqs.push({
      q: `What else does ${entityName} highlight?`,
      a: sentences.slice(2, 4).join(' '),
    });
  }

  return faqs.slice(0, 4);
}

function extractBrandLabel(url = '', title = '') {
  const segments = title
    .split(/\s*[|\-—:]\s*/)
    .map((s) => s.trim())
    .filter((s) => s && !/\.[a-z]{2,}$/i.test(s));

  // Prefer explicit short brand segment when leading segment is a descriptive keyword phrase (e.g. "Best ... | Brand")
  const primary = segments[0] || '';
  if (primary) {
    const primaryWords = primary.split(/\s+/).length;
    const isDescriptiveLead =
      primaryWords > 4 || /^(best|top|leading|how to|guide to|welcome to)\b/i.test(primary);
    if (!isDescriptiveLead) return primary;
    const secondaryBrand = segments.slice(1).find((s) => s.split(/\s+/).length >= 1 && s.split(/\s+/).length <= 4);
    if (secondaryBrand) return secondaryBrand;
  }

  try {
    const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    if (url.trim()) {
      const host = new URL(normalized).hostname.replace(/^www\./, '');
      const core = host.split('.')[0];
      if (core) return capitalizeFirst(core);
    }
  } catch {
    // ignore URL parse error
  }
  return primary || 'this pick';
}

const DOMAIN_PROFILES = [
  {
    id: 'institution',
    keywords: /\b(institute|university|college|academy|research university|laboratory|campus|iisc|iit|nit|faculty|admissions|fellowship|museum|hospital|ac\.in|\.edu)\b/i,
    noun: 'institution',
    audience: 'students, researchers, and academics',
    painPoint: 'scattered third-party summaries',
    actionVerb: 'explore',
    hashtags: ['#Research', '#Education', '#Innovation'],
    waInvite: 'Share this official link with students, colleagues, or anyone interested!',
    points: (topic, brand) => [
      `Official overview of research, programs, and academic focus at ${brand}`,
      `Direct verified details on ${topic} straight from the official portal`,
      `Clear starting point for prospective students, researchers, and collaborators`,
    ],
  },
  {
    id: 'education',
    keywords: /\b(study|learn|learning|exam|exams|student|students|course|courses|class|classes|tutor|tuition|notes|vedantu|byju|khan|homework|coding|math|science|revision|school|college|upsc|jee|neet|prep)\b/i,
    noun: 'platform',
    audience: 'students and learners',
    painPoint: 'confusing notes and unreliable answers',
    actionVerb: 'learn',
    hashtags: ['#Learning', '#StudyTips', '#Education'],
    waInvite: 'Feel free to share this with friends or classmates who might find it helpful!',
    points: (topic, brand) => [
      `Clear, step-by-step ${topic} explanations instead of overwhelming walls of text`,
      `Built around strong fundamentals on ${brand} so concepts actually stick`,
      `Easy to revisit anytime for quick daily practice and exam confidence`,
    ],
  },
  {
    id: 'food',
    keywords: /\b(bakery|bread|sourdough|cake|cakes|pastry|pastries|coffee|cafe|restaurant|food|recipe|kitchen|pickle|homemade|pizza|burger|catering|snack|sweet|meal|organic)\b/i,
    noun: 'kitchen',
    audience: 'food lovers and local families',
    painPoint: 'mass-produced options instead of real quality',
    actionVerb: 'taste',
    hashtags: ['#LocalFood', '#SmallBusiness', '#FreshDaily'],
    waInvite: 'Tag or forward this to anyone nearby who loves good food!',
    points: (topic, brand) => [
      `Freshly prepared ${topic} made with care—no shortcuts`,
      `Consistent quality from ${brand} that keeps locals coming back`,
      `Simple ordering and pickup so you never miss out on fresh batches`,
    ],
  },
  {
    id: 'localService',
    keywords: /\b(salon|hair|dental|clinic|doctor|dentist|plumber|plumbing|repair|auto|fitness|yoga|gym|spa|cleaning|service|booking|appointment|local|city)\b/i,
    noun: 'local team',
    audience: 'local customers',
    painPoint: 'hidden pricing and slow responses',
    actionVerb: 'book',
    hashtags: ['#LocalBusiness', '#TrustedService', '#SupportLocal'],
    waInvite: 'Save this contact or forward it to anyone in the neighborhood looking for help!',
    points: (topic, brand) => [
      `Straightforward ${topic} options with clear communication from start to finish`,
      `Friendly, dependable local care at ${brand} without surprise fees`,
      `Easy scheduling so you can book what you need in minutes`,
    ],
  },
  {
    id: 'software',
    keywords: /\b(app|apps|tool|tools|software|ai|seo|saas|platform|website|plugin|api|sdk|automation|code|markup|components|developer|developers|framework|react|ui|user interfaces|dashboard|analytics|marketing|productivity|template)\b/i,
    noun: 'tool',
    audience: 'creators, developers, and teams',
    painPoint: 'bloated tools that take hours just to set up',
    actionVerb: 'use',
    hashtags: ['#Productivity', '#Tech', '#Tools'],
    waInvite: 'Share this with anyone on your team who wants a faster workflow!',
    points: (topic, brand) => [
      `Gets you straight to working ${topic} results without complex setup`,
      `Clean, practical workflow on ${brand} built for busy people`,
      `Saves real time every week so you can focus on shipping`,
    ],
  },
  {
    id: 'ecommerce',
    keywords: /\b(shop|store|buy|order|price|discount|sale|delivery|shipping|product|brand|skincare|clothing|boutique|gift|handmade)\b/i,
    noun: 'brand',
    audience: 'smart shoppers',
    painPoint: 'gambling on low-quality products online',
    actionVerb: 'try',
    hashtags: ['#OnlineShopping', '#QualityFirst', '#SmallBusiness'],
    waInvite: 'Forward this to a friend who has been looking for this!',
    points: (topic, brand) => [
      `Thoughtfully made ${topic} with attention to everyday quality`,
      `Honest value from ${brand} with clear product details upfront`,
      `Smooth ordering and reliable delivery right to your door`,
    ],
  },
];

const DEFAULT_DOMAIN_PROFILE = {
  id: 'general',
  noun: 'option',
  audience: 'anyone exploring this space',
  painPoint: 'vague advice that wastes your time',
  actionVerb: 'explore',
  hashtags: ['#Growth', '#Tips', '#WorthSharing'],
  waInvite: 'Forward this to anyone who might find it useful!',
  points: (topic, brand) => [
    `Practical, easy-to-follow ${topic} insights without unnecessary jargon`,
    `Curated by ${brand} so you can focus on what actually works`,
    `Actionable takeaways you can put to work right away`,
  ],
};

function detectDomainProfile(combinedText = '') {
  let bestProfile = DEFAULT_DOMAIN_PROFILE;
  let bestScore = 0;

  for (const profile of DOMAIN_PROFILES) {
    const flags = profile.keywords.flags.includes('g')
      ? profile.keywords.flags
      : `${profile.keywords.flags}g`;
    const matches = combinedText.match(new RegExp(profile.keywords.source, flags)) || [];
    let uniqueScore = new Set(matches.map((m) => m.toLowerCase())).size;
    if (
      profile.id === 'institution' &&
      uniqueScore > 0 &&
      /\b(university|institute|research university)\b|\.(?:ac\.in|edu)\b/i.test(combinedText)
    ) {
      uniqueScore += 3;
    }
    if (uniqueScore > bestScore) {
      bestScore = uniqueScore;
      bestProfile = profile;
    }
  }
  return bestProfile;
}

function extractTraitPoints(allText = '', topic = '', brand = '') {
  const lower = allText.toLowerCase();
  const traits = [];

  if (/\b(trust|trusted|reliable|honest|authentic|verified)\b/.test(lower)) {
    traits.push(`Built on accurate, reliable ${topic} guidance you can genuinely trust`);
  }
  if (/\b(fast|quick|instant|minutes|today|same[- ]day|speed)\b/.test(lower)) {
    traits.push(`Fast, zero-friction ${topic} experience—get what you need in minutes`);
  }
  if (/\b(free|zero cost|no login|affordable|budget|cheap|value)\b/.test(lower)) {
    traits.push(`Accessible without paywalls or bloated costs—great everyday value`);
  }
  if (/\b(fresh|organic|homemade|artisan|natural|pure|no preservatives)\b/.test(lower)) {
    traits.push(`Fresh, clean quality with zero shortcuts or artificial filler`);
  }
  if (/\b(best|top|quality|premium|pro|expert)\b/.test(lower)) {
    traits.push(`Stands out from generic options by keeping ${topic} clear and dependable`);
  }
  if (/\b(beginner|simple|easy|step[- ]by[- ]step|clear|practical)\b/.test(lower)) {
    traits.push(`Beginner-friendly layout on ${brand} so anyone can start immediately`);
  }
  if (/\b(local|near|city|neighborhood|india|austin|delivery|ships)\b/.test(lower)) {
    traits.push(`Tailored for real customers with convenient access and quick support`);
  }

  return traits;
}

function extractCustomPoints(cleanBody = '', parsedDraft = null) {
  if (!cleanBody) return [];
  const parsed = parsedDraft || parseStructuredDraft(cleanBody);
  const proseItems = [];
  const kvBulletItems = [];
  const descriptiveBullets = [];

  for (const b of parsed.bulletFacts) {
    const cleanB = b.replace(/[.!?]+$/, '').trim();
    if (cleanB.length < 8 || cleanB.length > 160) continue;
    if (/^[A-Za-z][A-Za-z\s]{1,22}:\s+\S/.test(cleanB)) {
      kvBulletItems.push(cleanB);
    } else {
      descriptiveBullets.push(cleanB);
    }
  }

  for (const s of parsed.proseSentences) {
    const trimmed = s.replace(/[.!?]+$/, '').trim();
    if (!trimmed) continue;
    if (trimmed.includes('•') || trimmed.includes('|')) {
      const parts = trimmed
        .split(/\s*[•|]\s*/)
        .map((p) => p.trim())
        .filter((p) => p.split(/\s+/).length >= 3);
      if (parts.length >= 2) {
        proseItems.push(...parts);
        continue;
      }
    }
    const wordLen = trimmed.split(/\s+/).length;
    if (wordLen >= 5 && trimmed.length <= 185) {
      proseItems.push(trimmed);
    } else if (wordLen > 24 && trimmed.length > 185) {
      proseItems.push(truncateToChars(trimmed, 155).text.replace(/\.\.\.$/, ''));
    }
  }

  // Put rich descriptive bullets and narrative prose first, then concise Key: Value facts
  return [...new Set([...descriptiveBullets, ...proseItems, ...kvBulletItems])].map((item) =>
    capitalizeFirst(item)
  );
}

function cleanSentenceEnd(str = '') {
  return str.replace(/[.!?]+$/, '').trim();
}

function shortenForMobileBullet(str = '', maxChars = 105) {
  const clean = cleanSentenceEnd(str);
  if (clean.length <= maxChars) return clean;
  return truncateToChars(clean, maxChars).text.replace(/\.\.\.$/, '');
}

export function generateDistributionPack({
  title = '',
  meta = '',
  rawDraft = '',
  keyword = '',
  url = '',
  pageContext = '',
  postStyle = 'viral', // 'viral' | 'tips' | 'story'
  variation = 0,
}) {
  const cleanUrl = url.trim() || 'https://yoursite.com';
  const fluffChecked = analyzeAiFluff(rawDraft || meta || title);
  const cleanBody = (fluffChecked.cleanedText || rawDraft || '').trim();
  const parsedDraft = parseStructuredDraft(cleanBody);
  const sentences = parsedDraft.proseSentences;
  const wordCount = cleanBody ? cleanBody.split(/\s+/).filter(Boolean).length : 0;

  const topic = keyword.trim() || title.split(/[|\-—:]/)[0]?.trim() || 'this topic';
  const topicTitle = toTitleCase(topic);
  const brand = extractBrandLabel(url, title);
  const allContextText = `${title} ${keyword} ${cleanBody} ${pageContext} ${url}`;
  const domain = detectDomainProfile(allContextText);

  const customPoints = extractCustomPoints(cleanBody, parsedDraft);
  const ctx = parseContextSignals(pageContext);
  const sectionCandidates = [...parsedDraft.sections.map((s) => s.heading), ...ctx.sections]
    .filter((s) => !/^(overview|key facts)$/i.test(s));
  const traitPoints = extractTraitPoints(allContextText, topic, brand);
  const domainPoints = domain.points(topic, brand);

  // Build up to 5 unique high-signal points prioritizing extracted website facts/prose
  const hasRichDraft = sentences.length >= 2 || parsedDraft.bulletFacts.length >= 2 || wordCount >= 22;
  const s0Norm = cleanSentenceEnd(sentences[0] || '').toLowerCase();
  const s1Norm = cleanSentenceEnd(sentences[1] || '').toLowerCase();

  const allPoints = [];
  const candidates = [
    ...customPoints.filter((p) => {
      const pLow = p.toLowerCase();
      return !hasRichDraft || (pLow !== s0Norm && (!leadShouldIncludeS1(sentences) || pLow !== s1Norm));
    }),
    ...sectionCandidates,
    ...customPoints,
    ...traitPoints,
    ...domainPoints,
  ];

  for (const candidate of candidates) {
    const cleanCand = cleanSentenceEnd(candidate);
    if (!cleanCand || cleanCand.length < 5) continue;
    const norm = cleanCand.toLowerCase();
    const alreadyExists = allPoints.some(
      (existing) => existing.toLowerCase() === norm || existing.toLowerCase().includes(norm)
    );
    if (!alreadyExists) {
      allPoints.push(cleanCand);
    }
    if (allPoints.length >= 5) break;
  }

  const shortPitch =
    wordCount > 0 && wordCount <= 10 ? cleanSentenceEnd(cleanBody) : '';

  const v = variation % 3;

  // Lead context summarizes 1-2 real prose sentences directly from the website without repeating bullets
  let leadContext = '';
  if (hasRichDraft && sentences[0]) {
    const s0 = capitalizeFirst(cleanSentenceEnd(sentences[0])) + '.';
    if (s0.length < 125 && sentences[1]) {
      const s1 = capitalizeFirst(cleanSentenceEnd(sentences[1])) + '.';
      leadContext = s0.length + s1.length <= 245 ? `${s0} ${s1}` : s0;
    } else {
      leadContext = s0;
    }
  }

  const bulletPool = allPoints.filter((p) => !leadContext.toLowerCase().includes(p.toLowerCase()));
  const liBullets = (bulletPool.length >= 2 ? bulletPool : allPoints).slice(0, 3);
  const isNamedEntity = domain.id === 'institution' || hasKeywordOverlap(brand, topic);

  // -------------------------------------------------------------------------
  // 1. LinkedIn Post (Scroll-stopping 2-line hook + airy rhythm + contrast/list + comment link)
  // -------------------------------------------------------------------------
  let hookLine1 = '';
  let hookLine2 = '';
  let bodyIntro = '';
  let sectionLabel = '';
  let formattedBullets = '';
  let closingQuestion = '';

  if (postStyle === 'tips') {
    const tipHooks = isNamedEntity
      ? [
          [
            `Want the key highlights from ${brand} at a glance?`,
            `Here are ${liBullets.length} essential points directly from the page 👇`,
          ],
          [
            `Quick breakdown for ${domain.audience}:`,
            `${liBullets.length} facts and areas worth knowing on ${brand} 👇`,
          ],
          [
            `Saving you a deep dive into ${brand}:`,
            `Bookmark these ${liBullets.length} core takeaways 👇`,
          ],
        ]
      : [
          [
            `If you want real results with ${topic}, skip the noise.`,
            `Here are ${liBullets.length} things that actually stand out 👇`,
          ],
          [
            `Most ${domain.audience} waste hours dealing with ${domain.painPoint}.`,
            `Check these ${liBullets.length} points before picking your next ${domain.noun} 👇`,
          ],
          [
            `Want better ${topic} outcomes without overcomplicating your week?`,
            `Bookmark these ${liBullets.length} practical takeaways from ${brand} 👇`,
          ],
        ];
    [hookLine1, hookLine2] = tipHooks[v];
    bodyIntro =
      leadContext ||
      `You don’t need 10 tabs open to get ${topic} right—you just need one reliable standard${shortPitch ? ` (${lowercaseFirst(shortPitch)})` : ''}.`;
    sectionLabel = isNamedEntity ? `Core takeaways:` : `What stands out:`;
    formattedBullets = liBullets.map((b, i) => `${i + 1}. ${b}`).join('\n');
    closingQuestion = `Which of those ${liBullets.length} matters most for what you’re working on right now?`;
  } else if (postStyle === 'story') {
    const storyHooks = isNamedEntity
      ? [
          [
            `Spent a few minutes reviewing what ${brand} actually highlights right now.`,
            `A few specifics stood out more than expected 👇`,
          ],
          [
            `People hear about ${brand} all the time—`,
            `here’s what the page itself actually emphasizes 👇`,
          ],
          [
            `For ${domain.audience} tracking ${brand}:`,
            `Here is the clearest summary from the official source 👇`,
          ],
        ]
      : [
          [
            `I used to spend way too long dealing with ${domain.painPoint}.`,
            `Here’s what clicked once I looked closely at ${brand} 👇`,
          ],
          [
            `Getting ${topic} right shouldn’t feel like trial and error.`,
            `Here’s what stood out from ${brand} 👇`,
          ],
          [
            `Real talk for ${domain.audience}:`,
            `Finding the right option for ${topic} removes a lot of daily friction 👇`,
          ],
        ];
    [hookLine1, hookLine2] = storyHooks[v];
    bodyIntro =
      leadContext ||
      `When you’re juggling deadlines, ${domain.painPoint} slows everything down. Finding a dependable option like ${brand} changes your pace immediately.`;
    sectionLabel = `What stood out right away:`;
    formattedBullets = liBullets.map((b) => `→ ${b}`).join('\n');
    closingQuestion = isNamedEntity
      ? `Have you spent time exploring ${brand} recently?`
      : `What’s one ${domain.noun} for ${topic} you wish you had found sooner?`;
  } else {
    // 'viral' — high-contrast hook + crisp shift + scannable bullets
    const viralHooks = isNamedEntity
      ? [
          [
            `Looking for verified details on ${brand}?`,
            `Skip outdated third-party summaries—here’s what stands out directly from the source 👇`,
          ],
          [
            `Worth bookmarking for ${domain.audience}:`,
            `Here’s what makes ${brand} stand out right now 👇`,
          ],
          [
            `Most ${domain.audience} miss half of what ${brand} actually offers.`,
            `Here is a quick, clear overview 👇`,
          ],
        ]
      : [
          [
            `Most ${domain.audience} settle for average ${topic} for one simple reason:`,
            `They get stuck dealing with ${domain.painPoint} 👇`,
          ],
          [
            `Finding a ${domain.noun} for ${topic} you can actually trust shouldn’t be hard.`,
            `Here’s why ${brand} is worth paying attention to 👇`,
          ],
          [
            `Stop settling for generic ${topic} options.`,
            `Here’s what separates ${brand} from the rest 👇`,
          ],
        ];
    [hookLine1, hookLine2] = viralHooks[v];
    bodyIntro =
      leadContext ||
      (isNamedEntity
        ? `${brand} brings together key updates and official information for ${domain.audience}.`
        : `❌ Average ${topic}: inconsistent, hard to trust.\n✅ ${brand}: built for ${domain.audience} who care about quality.`);
    sectionLabel = isNamedEntity ? `Key highlights:` : `Why people choose it:`;
    formattedBullets = liBullets
      .map((b) => `→ ${b.replace(/^Key sections include\s+/i, '')}`)
      .join('\n');
    closingQuestion = isNamedEntity
      ? `Have you explored any of these details or updates from ${brand}?`
      : `What’s your go-to ${domain.noun} for ${topic} right now? Drop it in the comments 👇`;
  }

  const hookBlock = `${hookLine1}\n${hookLine2}`;
  const tagSlug = topic.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/).slice(0, 2).join('');
  const primaryTag = tagSlug ? `#${capitalizeFirst(tagSlug)}` : domain.hashtags[0];
  const hashtags = [...new Set([primaryTag, ...domain.hashtags])].slice(0, 3).join(' ');

  const linkedInPost = `${hookBlock}\n\n${bodyIntro}\n\n${sectionLabel}\n${formattedBullets}\n\n${closingQuestion}\n\n(Direct link to ${brand} is in the first comment so the feed stays clean 👇)`;
  const linkedInFirstComment = `Here’s the link to ${brand}: ${cleanUrl}\n\n${hashtags}`;

  // -------------------------------------------------------------------------
  // 2. WhatsApp Forward (Warm, human, grounded summary + concrete bullets)
  // -------------------------------------------------------------------------
  const waHeaders = isNamedEntity
    ? [
        `📌 *${brand} — Key Details & Overview*`,
        `👋 *Quick Overview: ${brand}*`,
        `✨ *Useful Info & Highlights: ${brand}*`,
      ]
    : [
        `📌 *${topicTitle} — Worth Saving (${brand})*`,
        `👋 *Quick ${topicTitle} Recommendation: ${brand}*`,
        `✨ *Helpful Find for ${topicTitle} (${brand})*`,
      ];
  const waHeader = waHeaders[v];
  const waPitchSuffix = shortPitch && customPoints.length < 2 ? ` (${lowercaseFirst(shortPitch)})` : '';
  const waIntro = hasRichDraft && sentences[0]
    ? truncateToChars(leadContext || sentences.slice(0, 2).join(' '), 230).text
    : `Sharing this in case anyone here is looking for reliable info on *${topic}* — *${brand}*${waPitchSuffix} is worth checking out:`;

  const waBulletSource = bulletPool.length >= 2 ? bulletPool : allPoints;
  const waBullets = waBulletSource
    .slice(0, 3)
    .map((p) => `✅ ${shortenForMobileBullet(p, 105)}`)
    .join('\n');

  const whatsAppForward = `${waHeader}\n\n${waIntro}\n\n${waBullets}\n\n🔗 Explore here: ${cleanUrl}\n_${domain.waInvite}_`;

  // -------------------------------------------------------------------------
  // 3. X (Twitter) Mini-Thread (Punchy, grounded insights, <= 275 chars each)
  // -------------------------------------------------------------------------
  const xOpeners = isNamedEntity
    ? [
        `1/4 Everything key about ${brand}—without digging through cluttered pages.\n\nHere’s a quick grounded breakdown 🧵👇`,
        `1/4 Worth knowing for ${domain.audience}:\n\nWhat ${brand} highlights directly on its page 🧵👇`,
        `1/4 Quick 30-second overview of ${brand}.\n\nKey highlights straight from the source 🧵👇`,
      ]
    : [
        `1/4 Half the stress around ${topic} comes from ${domain.painPoint}.\n\nHere’s how ${brand} keeps it clear and dependable 🧵👇`,
        `1/4 Most ${domain.audience} don’t need more ${topic} noise.\n\nHere’s a practical breakdown of ${brand} 🧵👇`,
        `1/4 If you’re exploring ${topic} right now, skip the guesswork.\n\nHere’s what stands out about ${brand} 🧵👇`,
      ];

  const xSummary =
    sentences[0] && sentences[0].length <= 225
      ? capitalizeFirst(cleanSentenceEnd(sentences[0]))
      : liBullets[0] || allPoints[0] || `Keep ${topic} clear and focused on real results`;
  const xPointA = liBullets[0] && !xSummary.toLowerCase().includes(liBullets[0].toLowerCase())
    ? liBullets[0]
    : allPoints[1] || domainPoints[0];
  const xPointB = liBullets[1] || allPoints[2] || domainPoints[1] || `Focus on verified fundamentals`;

  const tweet1 = truncateToChars(xOpeners[v], 275).text;
  const tweet2 = truncateToChars(`2/4 The overview:\n\n${xSummary}.`, 275).text;
  const tweet3 = truncateToChars(
    `3/4 Key highlights:\n\n• ${shortenForMobileBullet(xPointA, 110)}\n• ${shortenForMobileBullet(xPointB, 110)}`,
    275
  ).text;
  const tweet4 = truncateToChars(
    isNamedEntity
      ? `4/4 Want to explore full details, programs, or updates?\n\nVisit ${brand} 👉 ${cleanUrl}\n\nBookmark 1/4 for quick reference.`
      : `4/4 Ready to ${domain.actionVerb} ${topic} without the guesswork?\n\nTake a look at ${brand} 👉 ${cleanUrl}\n\nBookmark or repost 1/4 if this helped.`,
    275
  ).text;

  return {
    linkedInHook: hookBlock,
    linkedInPost,
    linkedInFirstComment,
    whatsAppForward,
    xThread: [tweet1, tweet2, tweet3, tweet4],
    detectedDomain: domain.id,
  };
}

function leadShouldIncludeS1(sentences = []) {
  return Boolean(sentences[0] && sentences[0].length < 125 && sentences[1]);
}

function inferTopicFromInputs(title = '', rawDraft = '', url = '') {
  const cleanTitle = title.split(/[|\-—:]/)[0]?.trim() || '';
  if (cleanTitle && !/\.[a-z]{2,}$/i.test(cleanTitle)) {
    const words = cleanTitle
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (words.length >= 1) return words.slice(0, 5).join(' ').toLowerCase();
  }
  if (url.trim()) {
    try {
      const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
      const u = new URL(normalized);
      const slug = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean).pop();
      if (slug) {
        return slug.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim().toLowerCase();
      }
      return u.hostname.replace(/^www\./, '').split('.')[0].toLowerCase();
    } catch {
      // ignore invalid URL
    }
  }
  const draftWords = rawDraft
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return draftWords.slice(0, 3).join(' ').toLowerCase();
}

function buildDirectAnswer({ title = '', rawDraft = '', keyword = '', url = '', pageContext = '' }) {
  const parsed = parseStructuredDraft(rawDraft);
  const sentences = parsed.proseSentences;
  const ctx = parseContextSignals(pageContext);
  if (sentences.length >= 2) {
    return sentences.slice(0, 2).join(' ');
  }
  const brand = capitalizeFirst(extractBrandLabel(url, title));
  const rawPhrase = rawDraft.replace(/^#+\s*/gm, '').trim().replace(/[.!?]+$/, '');
  const topic = keyword.trim() || title.split(/[|\-—:]/)[0]?.trim() || brand;

  if (sentences.length === 1 && sentences[0].split(/\s+/).length >= 5) {
    const cleanSent = capitalizeFirst(sentences[0].replace(/[.!?]+$/, ''));
    if (ctx.wikiSummary && ctx.wikiSummary.toLowerCase() !== cleanSent.toLowerCase()) {
      const secondSent = splitIntoSentences(ctx.wikiSummary)[1] || splitIntoSentences(ctx.wikiSummary)[0];
      if (secondSent && !cleanSent.toLowerCase().includes(secondSent.slice(0, 20).toLowerCase())) {
        return `${cleanSent}. ${secondSent}`;
      }
    }
    return hasKeywordOverlap(brand, topic)
      ? `${cleanSent}. Visit the official page to explore full details.`
      : `${cleanSent}. Explore ${brand} for verified details.`;
  }

  if (ctx.wikiSummary) {
    return splitIntoSentences(ctx.wikiSummary).slice(0, 2).join(' ');
  }

  const sameBrandTopic = hasKeywordOverlap(brand, topic);
  const sameDraftTopic =
    rawPhrase.toLowerCase() === topic.toLowerCase() ||
    rawPhrase.toLowerCase() === brand.toLowerCase() ||
    rawPhrase.toLowerCase().includes(topic.toLowerCase());

  if (sameBrandTopic) {
    const subject = toTitleCase(topic);
    return `${subject} provides practical options tailored to what you are looking for. Visit the page to explore available details and get started.`;
  }

  const detail = rawPhrase && !sameDraftTopic ? ` focused on ${lowercaseFirst(rawPhrase)}` : '';
  return `${brand} covers ${topic}${detail}. Visit the page to review key details and get started.`;
}

export function optimizePublishPackage({
  title = '',
  rawDraft = '',
  keyword = '',
  url = '',
  pageContext = '',
  existingMeta = '',
  postStyle = 'viral',
  variation = 0,
}) {
  const fluff = analyzeAiFluff(rawDraft);
  const deRobotizedDraft = fluff.cleanedText || rawDraft;
  const parsedDraft = parseStructuredDraft(deRobotizedDraft);

  const draftSentences = parsedDraft.proseSentences;
  const inferredTitle =
    title.trim() ||
    parsedDraft.explicitH1 ||
    (draftSentences[0]
      ? toTitleCase(truncateToChars(draftSentences[0].replace(/[.!?]+$/, ''), 56).text.replace(/\.\.\.$/, ''))
      : '') ||
    extractBrandLabel(url, '');
  const effectiveKeyword = keyword.trim() || inferTopicFromInputs(inferredTitle, deRobotizedDraft, url);

  const seedMeta =
    existingMeta.trim().length >= 90
      ? existingMeta.trim()
      : draftSentences.slice(0, 2).join(' ') || existingMeta.trim();

  const fixedSnippet = autoFixTitleMeta({
    title: inferredTitle,
    meta: seedMeta,
    keyword: effectiveKeyword,
  });

  const directAnswer = buildDirectAnswer({
    title: inferredTitle,
    rawDraft: deRobotizedDraft,
    keyword: effectiveKeyword,
    url,
    pageContext,
  });

  const formatted = formatMessyDraft(deRobotizedDraft, effectiveKeyword, pageContext);
  const faqs = generateFaqsFromDraft({
    title: fixedSnippet.title,
    rawDraft: deRobotizedDraft,
    keyword: effectiveKeyword,
    url,
    pageContext,
  });

  const ctx = parseContextSignals(pageContext);
  const extraParts = [deRobotizedDraft];
  if (ctx.wikiSummary && !deRobotizedDraft.toLowerCase().includes(ctx.wikiSummary.slice(0, 30).toLowerCase())) {
    extraParts.push(ctx.wikiSummary);
  }
  if (ctx.sections.length && draftSentences.length <= 1 && parsedDraft.bulletFacts.length === 0) {
    extraParts.push(ctx.sections.slice(0, 4).map((s) => `- ${s}`).join('\n'));
  }
  const enrichedDraftForSocial = extraParts.filter(Boolean).join('\n');

  const baseDistArgs = {
    title: inferredTitle || fixedSnippet.title,
    meta: fixedSnippet.meta,
    rawDraft: enrichedDraftForSocial,
    keyword: effectiveKeyword,
    url,
    pageContext,
    variation,
  };

  const distributionAngles = {
    viral: generateDistributionPack({ ...baseDistArgs, postStyle: 'viral' }),
    tips: generateDistributionPack({ ...baseDistArgs, postStyle: 'tips' }),
    story: generateDistributionPack({ ...baseDistArgs, postStyle: 'story' }),
  };

  const distributionPack = distributionAngles[postStyle] || distributionAngles.viral;

  const snippetEval = analyzeTitleMeta({
    title: fixedSnippet.title,
    meta: fixedSnippet.meta,
    keyword: effectiveKeyword,
    url,
  });

  const websiteAudit = evaluateWebsiteSeoAudit({
    url,
    title: title.trim() || inferredTitle,
    existingMeta: existingMeta.trim(),
    rawDraft: deRobotizedDraft,
    keyword: effectiveKeyword,
    pageContext,
    humanScore: fluff.humanScore,
    clicheCount: fluff.matches.length,
    clicheFirstMatch: fluff.matches[0] || null,
    suggestedTitle: fixedSnippet.title,
    suggestedMeta: fixedSnippet.meta,
  });

  return {
    seoTitle: fixedSnippet.title,
    metaDescription: fixedSnippet.meta,
    directAnswer,
    inferredTitle,
    inferredKeyword: effectiveKeyword,
    snippetEval,
    websiteAudit,
    formatted,
    faqs,
    distributionAngles,
    distributionPack,
    fluff,
    combinedScore: websiteAudit.score,
    coachBullets: websiteAudit.checks,
  };
}

export function evaluateWebsiteSeoAudit({
  url = '',
  title = '',
  existingMeta = '',
  rawDraft = '',
  keyword = '',
  pageContext = '',
  humanScore = 95,
  clicheCount = 0,
  clicheFirstMatch = null,
  suggestedTitle = '',
  suggestedMeta = '',
}) {
  const cleanUrl = url.trim();
  const cleanTitle = title.trim();
  const cleanKw = keyword.trim();
  const brandFromUrl = cleanUrl ? extractBrandLabel(cleanUrl, cleanTitle) : '';
  const parsedDraft = parseStructuredDraft(rawDraft);
  const ctx = parseContextSignals(pageContext);
  const proseText = parsedDraft.proseParagraphs.join(' ').trim();
  const plainWordCount = rawDraft
    .replace(/^#+\s*/gm, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const uniqueSections = new Set([
    ...parsedDraft.sections.map((s) => s.heading.toLowerCase()),
    ...ctx.sections.map((s) => s.toLowerCase()),
  ]);
  const headingCount = uniqueSections.size + (parsedDraft.explicitH1 || ctx.sections.length ? 1 : 0);

  // Pillar 1: Page Title & Topic Relevance (25 pts)
  const titleChars = cleanTitle.length;
  const titleDesktopPx = measureTextPx(cleanTitle, '20px Arial, sans-serif');
  const titleCut = titleChars > 65 || titleDesktopPx > DESKTOP_TITLE_MAX_PX + 25;
  let titleLenPts = 0;
  if (titleChars >= 30 && !titleCut) titleLenPts = 15;
  else if (titleCut && titleChars <= 82) titleLenPts = 11;
  else if (titleChars >= 18 && !titleCut) titleLenPts = 11;
  else if (titleChars > 0) titleLenPts = 8;

  const hasFullKw = cleanKw
    ? cleanTitle.toLowerCase().includes(cleanKw.toLowerCase()) || hasKeywordOverlap(cleanTitle, cleanKw)
    : false;
  const hasBrandOrPartial = cleanKw
    ? (brandFromUrl && cleanTitle.toLowerCase().includes(brandFromUrl.toLowerCase())) ||
      cleanKw
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length >= 4 && cleanTitle.toLowerCase().includes(w))
    : Boolean(cleanTitle);

  const firstKwWord = cleanKw.toLowerCase().split(/\s+/)[0] || '';
  const kwEarly = cleanKw && hasFullKw && firstKwWord && cleanTitle.toLowerCase().indexOf(firstKwWord) <= 35;
  const titleKwPts = cleanKw
    ? kwEarly
      ? 10
      : hasFullKw
        ? 8
        : hasBrandOrPartial
          ? 7
          : 3
    : cleanTitle.length >= 20
      ? 9
      : 5;
  const titlePts = titleLenPts + titleKwPts;

  let titleLabel = `Strong Page Title (${titleChars} chars / ${titleDesktopPx}px)`;
  let titleWhy = 'Your title fits cleanly in Google search results while signaling your brand and topic clearly.';
  let titleFix = 'Keep this concise title structure without exceeding ~62 characters.';

  if (!cleanTitle) {
    titleLabel = 'Missing Page Title (0/25 pts)';
    titleWhy = 'Search engines inspect the <title> tag first to rank your page and display the clickable search headline.';
    titleFix = suggestedTitle
      ? `Add the optimized title from SEO & Share: "${suggestedTitle}".`
      : 'Write a clear 45–58 character title placing your main topic first.';
  } else if (titleCut) {
    titleLabel = `Page Title runs slightly long (${titleChars} chars / ${titleDesktopPx}px)`;
    titleWhy = 'Google clips titles wider than ~60–65 characters with "...", which can hide trailing words or your brand name.';
    titleFix = suggestedTitle
      ? `Tighten to "${suggestedTitle}" (in SEO & Share) so 100% of the headline stays visible.`
      : 'Trim extra words so the full title fits under 60 characters.';
  } else if (cleanKw && !hasFullKw && !hasBrandOrPartial) {
    titleLabel = `Page Title misses topic "${cleanKw}"`;
    titleWhy = 'Searchers look for matching words right in your headline; missing your core topic reduces click-through rate.';
    titleFix = suggestedTitle
      ? `Switch to "${suggestedTitle}" in SEO & Share to include your main topic upfront.`
      : `Include "${cleanKw}" naturally near the beginning of your title.`;
  } else if (titleChars < 30) {
    titleLabel = `Short branded Page Title (${titleChars} chars)`;
    titleWhy = 'Short brand titles work for navigation, but adding your main offering or category captures new discovery searches.';
    titleFix = suggestedTitle
      ? `Expand with your core offering — e.g., "${suggestedTitle}".`
      : 'Add your main service or category alongside your brand to hit 45–58 characters.';
  }

  // Pillar 2: Meta Description & Snippet Quality (20 pts)
  const fallbackLeadMeta = parsedDraft.proseSentences.slice(0, 2).join(' ').trim();
  const hasStandaloneMeta = Boolean(existingMeta);
  const measuredMeta = existingMeta || fallbackLeadMeta;
  const metaChars = measuredMeta.length;
  const metaPx = measureTextPx(measuredMeta, '14px Arial, sans-serif');
  const metaCut = metaChars > 165 || (metaChars > 158 && metaPx > DESKTOP_META_MAX_PX + 100);

  let metaLenPts = 0;
  if (hasStandaloneMeta && metaChars >= 110 && !metaCut) metaLenPts = 13;
  else if (hasStandaloneMeta && metaChars >= 70 && !metaCut) metaLenPts = 10;
  else if (hasStandaloneMeta && metaCut && metaChars <= 200) metaLenPts = 10;
  else if (metaChars >= 70) metaLenPts = 8;
  else if (metaChars > 0) metaLenPts = 6;

  const hasKwInMeta = cleanKw
    ? measuredMeta.toLowerCase().includes(cleanKw.toLowerCase()) || hasKeywordOverlap(measuredMeta, cleanKw)
    : Boolean(measuredMeta);
  const hasBrandInMeta = brandFromUrl && measuredMeta.toLowerCase().includes(brandFromUrl.toLowerCase());
  const metaKwPts = measuredMeta
    ? cleanKw
      ? hasKwInMeta
        ? 7
        : hasBrandInMeta
          ? 5
          : 2
      : 6
    : 0;
  const metaPts = metaLenPts + metaKwPts;

  let metaLabel = `Well-balanced Meta Description (${metaChars} chars)`;
  let metaWhy = 'Your description reads cleanly in Google results without mid-sentence cutoff and highlights key value.';
  let metaFix = 'Keep this concise summary; update only if you want to test a stronger call-to-action.';

  if (!measuredMeta) {
    metaLabel = 'No Meta Description detected';
    metaWhy = 'Without a dedicated <meta name="description"> tag, search engines grab random page fragments or menu text.';
    metaFix = suggestedMeta
      ? `Paste the ready-to-use meta description from SEO & Share: "${suggestedMeta}".`
      : 'Write a 135–155 character summary covering what you offer and who it helps.';
  } else if (!hasStandaloneMeta && metaChars < 100) {
    metaLabel = `Lead snippet needs dedicated Meta Description (${metaChars} chars)`;
    metaWhy = 'Writing an explicit 135–155 character summary improves Google click-through rate compared to raw draft openers.';
    metaFix = suggestedMeta
      ? `Use the complete meta description in SEO & Share: "${suggestedMeta}".`
      : 'Add a dedicated 135–155 character <meta name="description"> tag in your page <head>.';
  } else if (metaChars < 75) {
    metaLabel = `Live Meta Description is brief (${metaChars} chars)`;
    metaWhy = 'Short descriptions leave valuable search preview space unused instead of explaining programs, features, or location.';
    metaFix = suggestedMeta
      ? `Replace with the fuller 140–155 char snippet in SEO & Share ("${suggestedMeta}").`
      : `Expand toward 135–155 characters with core specifics and "${cleanKw || 'your offering'}".`;
  } else if (metaChars < 110) {
    metaLabel = `Concise Meta Description (${metaChars} chars — room to enrich)`;
    metaWhy = 'Your snippet is clean and readable, though using ~135–155 characters lets you highlight one extra key benefit.';
    metaFix = suggestedMeta
      ? `Optional: test the expanded snippet in SEO & Share ("${suggestedMeta}").`
      : 'Consider adding 1 extra specific phrase (location, specialty, or key outcome) up to 150 chars.';
  } else if (metaCut) {
    metaLabel = `Live Meta Description may truncate (${metaChars} chars)`;
    metaWhy = 'Descriptions past ~160 chars get truncated by Google with "...", potentially cutting off important details.';
    metaFix = suggestedMeta
      ? `Tighten to "${suggestedMeta}" from SEO & Share so it finishes cleanly on a complete sentence.`
      : 'Tighten under 155 characters ending on a clean sentence.';
  } else if (cleanKw && !hasKwInMeta) {
    metaLabel = `Meta Description can include "${cleanKw}"`;
    metaWhy = 'Google bolds matching search terms inside descriptions, making your listing stand out visually.';
    metaFix = suggestedMeta
      ? `Check SEO & Share's snippet ("${suggestedMeta}") which naturally includes your topic.`
      : `Mention "${cleanKw}" naturally in the first sentence.`;
  }

  // Pillar 3: Page Content Depth & Headings (25 pts)
  let depthPts = 0;
  if (plainWordCount >= 150) depthPts = 15;
  else if (plainWordCount >= 80) depthPts = 12;
  else if (plainWordCount >= 35) depthPts = 8;
  else if (plainWordCount >= 15) depthPts = 5;
  else if (plainWordCount > 0) depthPts = 2;

  let structurePts = 2;
  if (headingCount >= 3) structurePts = 10;
  else if (headingCount >= 1) structurePts = 7;
  if (plainWordCount === 0 && uniqueSections.size === 0) structurePts = 0;
  const contentPts = depthPts + structurePts;

  let contentLabel = `Solid Content Depth & Structure (${plainWordCount} words, ${uniqueSections.size} sections)`;
  let contentWhy = 'Comprehensive explanatory text paired with H2/H3 section headings helps search engines index all core topics.';
  let contentFix = 'Keep organizing content into clear H2 sections with 2–3 informative sentences per section.';

  if (plainWordCount < 35) {
    contentLabel = `Thin Copy Depth (${plainWordCount} words extracted)`;
    contentWhy = 'Very short copy gives search engines too little context to rank for multiple relevant searches.';
    contentFix =
      'Add 120–200 words describing what you offer, who it is for, and key highlights — or use the H1–H3 layout from SEO & Share.';
  } else if (plainWordCount < 150 || uniqueSections.size < 2) {
    contentLabel = `Moderate Page Depth (${plainWordCount} words, ${uniqueSections.size} section heading${uniqueSections.size === 1 ? '' : 's'})`;
    contentWhy = 'Expanding informative body copy past 150 words with 2–3 clear H2 sections improves topical authority and readability.';
    contentFix =
      'Adopt the Structured H1–H3 Headings block in SEO & Share and flesh out key sections with factual details.';
  }

  // Pillar 4: Direct Overview & Visitor Clarity (15 pts)
  const overviewWords = proseText.split(/\s+/).filter(Boolean).length;
  const overviewPts = overviewWords >= 18 ? 8 : overviewWords >= 8 ? 5 : 2;
  const hasRichFacts =
    ctx.extractedFaqs.length >= 2 ||
    parsedDraft.bulletFacts.length >= 2 ||
    uniqueSections.size >= 3 ||
    parsedDraft.proseSentences.length >= 3;
  const faqSignalPts = ctx.extractedFaqs.length >= 2 ? 7 : hasRichFacts ? 6 : plainWordCount >= 20 ? 3 : 1;
  const clarityPts = overviewPts + faqSignalPts;

  let clarityLabel = 'Clear Overview & Visitor Information Signals';
  let clarityWhy = 'A clear introductory overview paired with organized highlights answers what the site does immediately.';
  let clarityFix = 'Copy the Direct Answer Summary and Visitor FAQs from SEO & Share to make answers even easier to scan.';

  if (clarityPts < 12) {
    clarityLabel = 'Could provide a clearer Direct Overview & FAQs';
    clarityWhy = 'Adding a crisp 2-sentence overview plus 3–4 direct visitor FAQs reduces bounce rate and captures quick-answer placements.';
    clarityFix = 'Paste the generated Direct Answer Summary (top of page) and Visitor FAQs (lower section) from SEO & Share.';
  }

  // Pillar 5: Clean URL & Natural Human Tone (15 pts)
  const isCleanHttps = cleanUrl && /^https:\/\/.+\..+/i.test(cleanUrl) && cleanUrl.length <= 75 && !cleanUrl.includes('?');
  const isValidUrl = cleanUrl && /^https?:\/\/.+\..+/i.test(cleanUrl);
  const urlPts = isCleanHttps ? 7 : isValidUrl ? 5 : 2;
  const tonePts = humanScore >= 85 ? 8 : humanScore >= 70 ? 6 : humanScore >= 55 ? 4 : 2;
  const techPts = urlPts + tonePts;

  const techLabel =
    clicheCount > 0
      ? `Found ${clicheCount} robotic AI ${clicheCount === 1 ? 'phrase' : 'phrases'} (${humanScore}/100 Human Tone)`
      : isCleanHttps
        ? `Clean HTTPS URL & Natural Human Tone (${humanScore}/100)`
        : !cleanUrl
          ? `Add Page URL + Natural Tone (${humanScore}/100)`
          : `Valid URL & Natural Human Tone (${humanScore}/100)`;
  const techWhy =
    clicheCount > 0 && clicheFirstMatch
      ? `Phrases like "${clicheFirstMatch.matchedText}" feel templated — replacing with "${clicheFirstMatch.replacement}" keeps copy credible.`
      : isCleanHttps
        ? 'Clean HTTPS links generate reliable preview cards on WhatsApp/LinkedIn and build immediate trust.'
        : 'Adding a clean HTTPS page URL improves preview cards across search and social sharing.';
  const techFix =
    clicheCount > 0
      ? 'Use the cleaned copy in SEO & Share and Social Posts where robotic clichés are already removed.'
      : !isCleanHttps
        ? 'Publish at a short HTTPS URL slug without long tracking parameters.'
        : 'Keep writing naturally with specific, factual details.';

  const checks = [
    {
      id: 'audit-title',
      category: 'Title & Topic',
      points: titlePts,
      maxPoints: 25,
      passed: titlePts >= 20,
      status: titlePts >= 20 ? 'pass' : titlePts >= 14 ? 'warn' : 'error',
      label: titleLabel,
      why: titleWhy,
      howToFix: titleFix,
    },
    {
      id: 'audit-meta',
      category: 'Meta Description',
      points: metaPts,
      maxPoints: 20,
      passed: metaPts >= 16,
      status: metaPts >= 16 ? 'pass' : metaPts >= 11 ? 'warn' : 'error',
      label: metaLabel,
      why: metaWhy,
      howToFix: metaFix,
    },
    {
      id: 'audit-content',
      category: 'Depth & Headings',
      points: contentPts,
      maxPoints: 25,
      passed: contentPts >= 19,
      status: contentPts >= 19 ? 'pass' : contentPts >= 12 ? 'warn' : 'error',
      label: contentLabel,
      why: contentWhy,
      howToFix: contentFix,
    },
    {
      id: 'audit-clarity',
      category: 'Overview & FAQs',
      points: clarityPts,
      maxPoints: 15,
      passed: clarityPts >= 12,
      status: clarityPts >= 12 ? 'pass' : clarityPts >= 8 ? 'warn' : 'error',
      label: clarityLabel,
      why: clarityWhy,
      howToFix: clarityFix,
    },
    {
      id: 'audit-tech',
      category: 'URL & Human Tone',
      points: techPts,
      maxPoints: 15,
      passed: techPts >= 13,
      status: techPts >= 13 ? 'pass' : techPts >= 9 ? 'warn' : 'error',
      label: techLabel,
      why: techWhy,
      howToFix: techFix,
    },
  ];

  const totalScore = Math.min(100, Math.max(0, checks.reduce((sum, c) => sum + c.points, 0)));

  // Deterministic projected readiness score when applying QuickSEO's fixed Title, Meta, H1-H3, Direct Answer & FAQs
  const optTitlePts = suggestedTitle ? 25 : titlePts;
  const optMetaPts = suggestedMeta ? 20 : metaPts;
  const optContentPts = Math.max(contentPts, Math.min(25, depthPts + 10));
  const optClarityPts = 15; // Direct Answer Summary + Visitor FAQs generated
  const optTechPts = Math.max(techPts, urlPts + 8); // AI clichés stripped cleanly
  const optimizedScore = Math.min(
    100,
    Math.max(totalScore, optTitlePts + optMetaPts + optContentPts + optClarityPts + optTechPts)
  );

  return {
    score: totalScore,
    optimizedScore,
    humanScore: Math.min(100, Math.max(0, Math.round(humanScore))),
    clicheCount,
    checks,
  };
}

// ---------------------------------------------------------------------------
// String Utilities
// ---------------------------------------------------------------------------
function hasKeywordOverlap(text = '', keyword = '') {
  if (!text || !keyword) return false;
  const textLower = text.toLowerCase();
  const kwLower = keyword.toLowerCase();
  if (textLower.includes(kwLower)) return true;
  const sigWords = kwLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  if (sigWords.length === 0) return false;
  const matched = sigWords.filter((w) => textLower.includes(w)).length;
  return matched / sigWords.length >= 0.7;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function lowercaseFirst(str) {
  if (!str) return '';
  // Preserve acronyms / institutional abbreviations like IISc, AI, IIT, MIT, API
  if (/^[A-Z]{2,}/.test(str)) return str;
  return str.charAt(0).toLowerCase() + str.slice(1);
}

function toTitleCase(str) {
  const smallWords = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
  return str
    .split(/\s+/)
    .map((word, idx) => {
      if (/^[A-Z]{2,}[a-z]*$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (idx > 0 && smallWords.has(lower)) return lower;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}
