// Optional client-side Gemini API enhancement (100% optional; app works fully offline/rule-based without it)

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
    if (apiKey) {
      localStorage.setItem(STORAGE_KEY_API, apiKey.trim());
    } else {
      localStorage.removeItem(STORAGE_KEY_API);
    }
    localStorage.setItem(STORAGE_KEY_ENABLED, String(Boolean(enabled)));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

async function callGemini(apiKey, prompt, expectJson = false) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.5,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || `Gemini API returned ${res.status}`;
    throw new Error(msg);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }

  if (expectJson) {
    return JSON.parse(text);
  }
  return text.trim();
}

export async function enhanceTitleMetaWithGemini(apiKey, { title, meta, keyword }) {
  const prompt = `You are a helpful SEO editor for small businesses. Rewrite this page title and meta description so they never get cut off on Google or WhatsApp.
Rules:
- Page Title MUST be 50 to 58 characters long and keep the target keyword near the beginning if provided.
- Meta Description MUST be 140 to 155 characters long, natural, compelling, and include the keyword.
- Return ONLY JSON with keys "title" and "meta".

Target Keyword: ${keyword || 'None specified'}
Current Title: ${title || 'None'}
Current Meta Description: ${meta || 'None'}`;

  return callGemini(apiKey, prompt, true);
}

export async function enhanceDraftWithGemini(apiKey, { rawText, keyword }) {
  const prompt = `You are a clear, jargon-free SEO editor. Reformat the messy draft below into clean Markdown using one H1 (#), helpful H2 (##) and H3 (###) headings, and short scannable 2-3 sentence paragraphs. Preserve all facts from the user's draft and weave the target keyword naturally (around 1-2% density, never spammy). Return ONLY the Markdown text.

Target Keyword: ${keyword || 'None specified'}
Draft:
${rawText}`;

  return callGemini(apiKey, prompt, false);
}

export async function humanizeWithGemini(apiKey, text) {
  const prompt = `Rewrite the text below so it sounds like a warm, honest, direct human wrote it for real customers. Remove robotic AI clichés ("delve into", "testament to", "game-changer", "in today's fast-paced world", "unlock the power", "tapestry", etc.) while keeping the exact meaning and helpful details. Use plain, clear everyday words. Return ONLY the rewritten text.

Text:
${text}`;

  return callGemini(apiKey, prompt, false);
}

export async function enhanceLocalKitWithGemini(apiKey, { businessName, category, city, services, highlight }) {
  const prompt = `Write a local SEO kit for a small business.
Business Name: ${businessName}
Category: ${category}
City: ${city}
Key Services: ${services}
Extra Detail: ${highlight || 'Friendly local service'}

Rules:
1. "bio": A Google Business Profile description between 480 and 680 characters (strictly under 750 characters). Mention the business name, city, and services in the opening 2 sentences. Sound warm and authentic, zero robotic clichés.
2. "faqs": Array of exactly 5 objects with "q" and "a" tailored to this business and city.
Return ONLY JSON: { "bio": "...", "faqs": [{ "q": "...", "a": "..." }] }`;

  return callGemini(apiKey, prompt, true);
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
