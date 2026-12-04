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
    const nonKwPart = titleParts.find((p) => !hasKeywordOverlap(p, kw));
    const subject = nonKwPart || (kw ? toTitleCase(kw) : 'Our page');
    nextMeta =
      kw && !hasKeywordOverlap(subject, kw)
        ? `${subject} for ${kw}: ${lowercaseFirst(cleanPhrase)} with clear overview details and official resources.`
        : `${toTitleCase(kw || subject)}: ${lowercaseFirst(cleanPhrase)} — clear details and direct access on the official page.`;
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
    .replace(/\s+(?:in|on|at|to|for|of|with|by|from|and|or|but|as|the|a|an)$/i, '')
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
    .replace(/\b(e\.g|i\.e|etc|vs|Dr|Mr|Mrs|Ms|Prof|Inc|Ltd|St)\./gi, '$1__DOT__')
    .replace(/\s+/g, ' ')
    .trim();

  const rawSentences = protectedText.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/);
  return rawSentences
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter(Boolean);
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

  // Split existing newlines, then break up any huge blocks into 2-3 sentence paragraphs
  const rawLines = input
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  let candidateH1 = '';
  const bodyLines = [...rawLines];

  // Check if first line is already a short title
  if (bodyLines.length > 1 && bodyLines[0].split(/\s+/).length <= 12 && !/[.!?]$/.test(bodyLines[0])) {
    candidateH1 = bodyLines.shift().replace(/^#+\s*/, '').trim();
  }

  // Break body lines into concise paragraphs (max ~55 words or 2-3 sentences)
  const paragraphs = [];
  for (const line of bodyLines) {
    const cleanLine = line.replace(/^#+\s*/, '').trim();
    const sentences = splitIntoSentences(cleanLine);
    if (sentences.length <= 2 && cleanLine.split(/\s+/).length <= 60) {
      paragraphs.push(cleanLine);
      continue;
    }
    let current = [];
    let currentWords = 0;
    for (const sentence of sentences) {
      const sWords = sentence.split(/\s+/).length;
      if (current.length >= 2 || (current.length >= 1 && currentWords + sWords > 58)) {
        paragraphs.push(current.join(' '));
        current = [sentence];
        currentWords = sWords;
      } else {
        current.push(sentence);
        currentWords += sWords;
      }
    }
    if (current.length) {
      paragraphs.push(current.join(' '));
    }
  }

  // Synthesize H1 cleanly without generic filler
  if (!candidateH1) {
    if (cleanKw) {
      candidateH1 = toTitleCase(cleanKw);
    } else {
      candidateH1 = extractHeadingFromSentence(paragraphs[0] || 'Page Overview', 1);
    }
  } else if (cleanKw && !hasKeywordOverlap(candidateH1, cleanKw)) {
    candidateH1 = `${candidateH1} — ${toTitleCase(cleanKw)}`;
  }

  // Build structured blocks (H1, intro P, H2 sections, H3 sub-sections)
  const blocks = [{ type: 'h1', text: candidateH1 }];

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
    // Keep first paragraph as intro directly under H1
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
  return {
    sections: secMatch
      ? secMatch[1].split('|').map((s) => s.trim()).filter(Boolean).slice(0, 4)
      : [],
    wikiSummary: wikiMatch ? wikiMatch[1].trim() : '',
    excerpt: excerptMatch ? excerptMatch[1].trim() : '',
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
  const brand = capitalizeFirst(extractBrandLabel(url, title));
  const rawTopic = keyword.trim() || title.split(/[|\-—:]/)[0]?.trim() || brand;
  const entityName =
    brand && brand.length >= 2 && brand !== 'This pick'
      ? brand
      : toTitleCase(rawTopic);

  const sentences = splitIntoSentences(cleanDraft);
  const ctx = parseContextSignals(pageContext);
  const allText = `${title} ${keyword} ${cleanDraft} ${pageContext} ${url}`;
  const domain = detectDomainProfile(allText);
  const cleanUrl = url.trim() || 'the official website';

  // Q1: Core factual summary
  const overviewAnswer =
    sentences.slice(0, 2).join(' ') ||
    ctx.wikiSummary ||
    ctx.excerpt ||
    `${entityName} focuses on ${rawTopic}—visit the official page for complete details.`;

  // Q2: Domain-authentic question grounded in real sections/sentences/context
  let q2 = `What does ${entityName} offer?`;
  let a2 = '';

  const extraSentence = sentences[2] || sentences[1] || ctx.excerpt || ctx.wikiSummary;
  if (domain.id === 'institution') {
    q2 = `What academic and research areas does ${entityName} focus on?`;
    a2 = ctx.sections.length
      ? `${entityName} highlights key areas including ${ctx.sections.slice(0, 3).join(', ')}. ${extraSentence || ''}`.trim()
      : extraSentence ||
        `${entityName} centers on ${rawTopic}, with official departments, programs, and admissions details published on its website.`;
  } else if (domain.id === 'food') {
    q2 = `What specialties is ${entityName} known for?`;
    a2 = extraSentence || (cleanDraft ? `${entityName} highlights ${cleanDraft}.` : `${entityName} focuses on fresh ${rawTopic}.`);
  } else if (domain.id === 'localService') {
    q2 = `What services are available at ${entityName}?`;
    a2 = extraSentence || (cleanDraft ? `${entityName} provides ${cleanDraft}.` : `${entityName} offers ${rawTopic} services.`);
  } else if (domain.id === 'software') {
    q2 = `What can you do with ${entityName}?`;
    a2 = extraSentence || `${entityName} provides ${rawTopic} capabilities designed around a straightforward workflow.`;
  } else {
    q2 = `What key details are covered on ${entityName}?`;
    a2 = ctx.sections.length
      ? `The page covers ${ctx.sections.slice(0, 3).join(', ')}. ${extraSentence || ''}`.trim()
      : extraSentence || `${entityName} highlights ${rawTopic} with practical details for visitors.`;
  }

  // Q3: Official source / next steps (never generic "getting started takes minutes")
  const sectionsHint = ctx.sections.length
    ? ` (including ${ctx.sections.slice(0, 2).join(' and ')})`
    : '';
  const q3 =
    domain.id === 'institution'
      ? `Where can I find official admissions, research, and campus details for ${entityName}?`
      : `Where can I verify official details and updates for ${entityName}?`;
  const a3 = `All verified information${sectionsHint} is available directly on ${cleanUrl}.`;

  const faqs = [
    { q: `What is ${entityName} known for?`, a: overviewAnswer },
    { q: q2, a: a2 },
    { q: q3, a: a3 },
  ];

  if (sentences.length >= 4) {
    faqs.push({
      q: `Who is ${entityName} best suited for?`,
      a: sentences.slice(1, 3).join(' '),
    });
  }

  return faqs.slice(0, 4);
}

function extractBrandLabel(url = '', title = '') {
  const cleanTitle = title.split(/[|\-—:]/)[0]?.trim() || '';
  if (cleanTitle && !/\.[a-z]{2,}$/i.test(cleanTitle) && cleanTitle.split(/\s+/).length <= 5) {
    return cleanTitle;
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
  return cleanTitle || 'this pick';
}

const DOMAIN_PROFILES = [
  {
    id: 'institution',
    keywords: /\b(institute|university|college|academy|research|laboratory|labs|campus|iisc|iit|nit|mit|faculty|admissions|fellowship|foundation|nonprofit|museum|library|hospital|ac\.in|edu)\b/i,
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
    keywords: /\b(salon|hair|dental|clinic|doctor|dentist|plumber|plumbing|repair|auto|fitness|yoga|gym|spa|cleaning|service|booking|appointment|clinic|local|city)\b/i,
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
    keywords: /\b(app|tool|software|ai|seo|saas|platform|website|plugin|api|automation|code|developer|dashboard|analytics|marketing|productivity|template)\b/i,
    noun: 'tool',
    audience: 'creators, founders, and small teams',
    painPoint: 'bloated tools that take hours just to set up',
    actionVerb: 'use',
    hashtags: ['#Productivity', '#Tools', '#SmallBusiness'],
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
  for (const profile of DOMAIN_PROFILES) {
    if (profile.keywords.test(combinedText)) {
      return profile;
    }
  }
  return DEFAULT_DOMAIN_PROFILE;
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

function extractCustomPoints(cleanBody = '') {
  if (!cleanBody) return [];
  // Break sentences first, then split comma/bullet lists if sentences are sparse
  const sentences = splitIntoSentences(cleanBody);
  const items = [];

  for (const s of sentences) {
    const trimmed = s.replace(/[.!?]+$/, '').trim();
    if (!trimmed) continue;
    if (trimmed.includes(',') || trimmed.includes(';') || trimmed.includes('•')) {
      const parts = trimmed
        .split(/\s*[,;•|]\s*|\s+and\s+/i)
        .map((p) => p.trim())
        .filter((p) => p.split(/\s+/).length >= 2);
      if (parts.length >= 2) {
        items.push(...parts);
        continue;
      }
    }
    if (trimmed.split(/\s+/).length >= 5) {
      items.push(trimmed);
    }
  }

  return [...new Set(items)].map((item) => capitalizeFirst(item));
}

function cleanSentenceEnd(str = '') {
  return str.replace(/[.!?]+$/, '').trim();
}

function shortenForMobileBullet(str = '', maxChars = 88) {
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
  postStyle = 'viral', // 'viral' | 'tips' | 'story'
  variation = 0,
}) {
  const cleanUrl = url.trim() || 'https://yoursite.com';
  const fluffChecked = analyzeAiFluff(rawDraft || meta || title);
  const cleanBody = (fluffChecked.cleanedText || rawDraft || '').trim();
  const sentences = splitIntoSentences(cleanBody);
  const wordCount = cleanBody ? cleanBody.split(/\s+/).filter(Boolean).length : 0;

  const topic = keyword.trim() || title.split(/[|\-—:]/)[0]?.trim() || 'this topic';
  const topicTitle = toTitleCase(topic);
  const brand = extractBrandLabel(url, title);
  const allContextText = `${title} ${keyword} ${cleanBody} ${url}`;
  const domain = detectDomainProfile(allContextText);

  const customPoints = extractCustomPoints(cleanBody);
  const traitPoints = extractTraitPoints(allContextText, topic, brand);
  const domainPoints = domain.points(topic, brand);

  // Build up to 4 unique high-signal points prioritizing user's words
  const allPoints = [];
  for (const candidate of [...customPoints, ...traitPoints, ...domainPoints]) {
    const cleanCand = cleanSentenceEnd(candidate);
    if (!cleanCand) continue;
    const norm = cleanCand.toLowerCase();
    const alreadyExists = allPoints.some(
      (existing) => existing.toLowerCase() === norm || existing.toLowerCase().includes(norm)
    );
    if (!alreadyExists) {
      allPoints.push(cleanCand);
    }
    if (allPoints.length >= 4) break;
  }

  const hasRichDraft = sentences.length >= 2 && wordCount >= 18;
  const shortPitch =
    wordCount > 0 && wordCount <= 10 ? cleanSentenceEnd(cleanBody) : '';

  const v = variation % 3;

  // Separate opener context from bullets so LinkedIn never duplicates sentence #1
  const leadContext = hasRichDraft ? capitalizeFirst(cleanSentenceEnd(sentences[0])) + '.' : '';
  const bulletPool = hasRichDraft
    ? allPoints.filter((p) => p.toLowerCase() !== cleanSentenceEnd(sentences[0]).toLowerCase())
    : allPoints;
  const liBullets = (bulletPool.length >= 2 ? bulletPool : allPoints).slice(0, 3);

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
    const tipHooks = [
      [
        `If you want real results with ${topic}, skip the noise.`,
        `Here are 3 things that actually move the needle 👇`,
      ],
      [
        `Most ${domain.audience} waste hours dealing with ${domain.painPoint}.`,
        `Use this 3-part checklist before you pick your next ${domain.noun} 👇`,
      ],
      [
        `Want better ${topic} outcomes without overcomplicating your week?`,
        `Bookmark these 3 practical takeaways from ${brand} 👇`,
      ],
    ];
    [hookLine1, hookLine2] = tipHooks[v];
    bodyIntro =
      leadContext ||
      `You don’t need 10 tabs open to get ${topic} right—you just need one reliable standard${shortPitch ? ` (${lowercaseFirst(shortPitch)})` : ''}.`;
    sectionLabel = `What to focus on:`;
    formattedBullets = liBullets.map((b, i) => `${i + 1}. ${b}`).join('\n');
    closingQuestion = `Which of those ${liBullets.length} makes the biggest difference for you right now?`;
  } else if (postStyle === 'story') {
    const storyHooks = [
      [
        `I used to spend way too long dealing with ${domain.painPoint}.`,
        `Here’s what clicked once I looked closely at ${brand} 👇`,
      ],
      [
        `Getting ${topic} right shouldn’t feel like trial and error.`,
        `Here’s the honest lesson that changed how I approach it 👇`,
      ],
      [
        `Real talk for ${domain.audience}:`,
        `The right ${domain.noun} for ${topic} saves more than time—it removes the friction 👇`,
      ],
    ];
    [hookLine1, hookLine2] = storyHooks[v];
    bodyIntro =
      leadContext ||
      `When you’re juggling deadlines, ${domain.painPoint} slows everything down. Finding a dependable option like ${brand} changes your pace immediately.`;
    sectionLabel = `What stood out right away:`;
    formattedBullets = liBullets.map((b) => `→ ${b}`).join('\n');
    closingQuestion = `What’s one ${domain.noun} for ${topic} you wish you had found sooner?`;
  } else {
    // 'viral' — high-contrast hook + crisp shift + scannable bullets
    const isNamedEntity = domain.id === 'institution' || hasKeywordOverlap(brand, topic);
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
    sectionLabel = isNamedEntity ? `Key highlights on the page:` : `Why people choose it:`;
    formattedBullets = liBullets
      .map((b) => `→ ${b.replace(/^Key sections include\s+/i, '')}`)
      .join('\n');
    closingQuestion = isNamedEntity
      ? `Have you explored any of these programs or updates from ${brand}?`
      : `What’s your go-to ${domain.noun} for ${topic} right now? Drop it in the comments 👇`;
  }

  const hookBlock = `${hookLine1}\n${hookLine2}`;
  const tagSlug = topic.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/).slice(0, 2).join('');
  const primaryTag = tagSlug ? `#${capitalizeFirst(tagSlug)}` : domain.hashtags[0];
  const hashtags = [...new Set([primaryTag, ...domain.hashtags])].slice(0, 3).join(' ');

  const linkedInPost = `${hookBlock}\n\n${bodyIntro}\n\n${sectionLabel}\n${formattedBullets}\n\n${closingQuestion}\n\n(Direct link to ${brand} is in the first comment so the feed stays clean 👇)`;
  const linkedInFirstComment = `Here’s the link to ${brand}: ${cleanUrl}\n\n${hashtags}`;

  // -------------------------------------------------------------------------
  // 2. WhatsApp Forward (Warm, human, ultra-scannable for groups & Status)
  // -------------------------------------------------------------------------
  const waHeaders = [
    `📌 *${topicTitle} — Worth Saving (${brand})*`,
    `👋 *Quick ${topicTitle} Recommendation: ${brand}*`,
    `✨ *Helpful Find for ${topicTitle} (${brand})*`,
  ];
  const waHeader = waHeaders[v];
  const waPitchSuffix = shortPitch && customPoints.length < 2 ? ` (${lowercaseFirst(shortPitch)})` : '';
  const waIntro = hasRichDraft
    ? sentences.slice(0, 2).join(' ')
    : `Sharing this in case anyone here is looking for a solid option for *${topic}* — *${brand}*${waPitchSuffix} is genuinely worth checking out:`;

  const waBullets = allPoints
    .slice(0, 3)
    .map((p) => `✅ ${shortenForMobileBullet(p, 88)}`)
    .join('\n');

  const whatsAppForward = `${waHeader}\n\n${waIntro}\n\n${waBullets}\n\n🔗 Check it out: ${cleanUrl}\n_${domain.waInvite}_`;

  // -------------------------------------------------------------------------
  // 3. X (Twitter) Mini-Thread (Punchy micro-hooks, distinct insights, <= 275 chars each)
  // -------------------------------------------------------------------------
  const xOpeners = [
    `1/4 Half the stress around ${topic} comes from ${domain.painPoint}.\n\nHere’s why ${brand} makes it way simpler 🧵👇`,
    `1/4 Most ${domain.audience} don’t need more ${topic} noise.\n\nThey need one ${domain.noun} that actually delivers. A quick breakdown 🧵👇`,
    `1/4 If you’re exploring ${topic} right now, skip the guesswork.\n\nHere’s what actually works with ${brand} 🧵👇`,
  ];

  const xPoint1 = allPoints[0] || `Keep ${topic} clear and focused on real results`;
  const xPoint2 = allPoints[1] || domainPoints[1] || `Stay consistent without wasting hours`;
  const xPoint3 = allPoints[2] || domainPoints[2] || `Focus on fundamentals that stick`;

  const tweet1 = truncateToChars(xOpeners[v], 275).text;
  const tweet2 = truncateToChars(
    `2/4 Clarity beats clutter.\n\n${xPoint1}.`,
    275
  ).text;
  const tweet3 = truncateToChars(
    `3/4 What keeps ${domain.audience} coming back:\n\n• ${shortenForMobileBullet(xPoint2, 110)}\n• ${shortenForMobileBullet(xPoint3, 110)}`,
    275
  ).text;
  const tweet4 = truncateToChars(
    `4/4 Ready to ${domain.actionVerb} ${topic} without the guesswork?\n\nTake a look at ${brand} 👉 ${cleanUrl}\n\nBookmark or repost 1/4 if this saved you time.`,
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
  const sentences = splitIntoSentences(rawDraft);
  const ctx = parseContextSignals(pageContext);
  if (sentences.length >= 2) {
    return sentences.slice(0, 2).join(' ');
  }
  const brand = capitalizeFirst(extractBrandLabel(url, title));
  const rawPhrase = rawDraft.trim().replace(/[.!?]+$/, '');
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

  const draftSentences = splitIntoSentences(deRobotizedDraft);
  const inferredTitle =
    title.trim() ||
    (draftSentences[0] ? truncateToChars(draftSentences[0], 56).text.replace(/\.\.\.$/, '') : '') ||
    extractBrandLabel(url, '');
  const effectiveKeyword = keyword.trim() || inferTopicFromInputs(inferredTitle, deRobotizedDraft, url);

  const seedMeta = existingMeta.trim() || draftSentences.slice(0, 2).join(' ');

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
  const enrichedDraftForSocial =
    ctx.sections.length && draftSentences.length <= 1
      ? `${deRobotizedDraft} Key sections include ${ctx.sections.slice(0, 3).join(', ')}.`
      : deRobotizedDraft;

  const baseDistArgs = {
    title: inferredTitle || fixedSnippet.title,
    meta: fixedSnippet.meta,
    rawDraft: enrichedDraftForSocial,
    keyword: effectiveKeyword,
    url,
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

  const combinedScore = Math.round(
    snippetEval.score * 0.45 +
      (formatted.score || 60) * 0.3 +
      (fluff.humanScore || 85) * 0.25
  );

  const coachBullets = [
    ...snippetEval.checks.slice(0, 2),
    fluff.matches.length > 0
      ? {
          id: 'fluff-stripped',
          passed: true,
          status: 'pass',
          label: `Removed ${fluff.matches.length} robotic AI ${fluff.matches.length === 1 ? 'phrase' : 'phrases'}`,
          why: `Swapping clichés like "${fluff.matches[0].matchedText}" for "${fluff.matches[0].replacement}" keeps your LinkedIn, X, and Google copy sounding human.`,
        }
      : {
          id: 'fluff-clean',
          passed: true,
          status: 'pass',
          label: `Natural human tone (${fluff.humanScore || 95}/100 Human Score)`,
          why: 'Clear, direct words build trust fast and keep visitors reading longer on Google and social feeds.',
        },
    {
      id: 'dist-ready',
      passed: true,
      status: 'pass',
      label: 'Structured H1–H3, Direct Answer & Social Hooks generated',
      why: 'Adding a clear 2-sentence answer summary helps both search engines and visitors understand your offer immediately.',
    },
  ];

  return {
    seoTitle: fixedSnippet.title,
    metaDescription: fixedSnippet.meta,
    directAnswer,
    inferredTitle,
    inferredKeyword: effectiveKeyword,
    snippetEval,
    formatted,
    faqs,
    distributionAngles,
    distributionPack,
    fluff,
    combinedScore: Math.min(100, Math.max(0, combinedScore)),
    coachBullets,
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
