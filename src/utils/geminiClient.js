// Optional client-side Gemini API enhancement (100% optional; app works offline/rule-based without it)

const STORAGE_KEY_API = 'quickseo_gemini_api_key';
const STORAGE_KEY_ENABLED = 'quickseo_gemini_enabled';

const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.8-flash-lite',
];
let cachedWorkingModel = null;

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

function stripJsonFences(raw = '') {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function isAuthError(status, msg = '') {
  if (status === 401 || status === 403) return true;
  return /API key not valid|API_KEY_INVALID|permission|unauthenticated|forbidden/i.test(msg);
}

function formatFriendlyGeminiError(err) {
  const msg = err?.message || '';
  if (/limit:\s*0/i.test(msg) || /exceeded your current quota/i.test(msg)) {
    if (/limit:\s*0/i.test(msg)) {
      return 'Your key is valid, but Google set Free Tier quota to 0 on your project/region. Enable billing or a Free Tier project in Google AI Studio.';
    }
    const retryMatch = msg.match(/retry in\s+([0-9hms.]+)/i);
    return retryMatch
      ? `Google Free Tier rate limit reached (retry in ${retryMatch[1]}).`
      : 'Google Free Tier quota limit reached right now.';
  }
  return msg || 'Could not reach Gemini API';
}

function extractModelVersionScore(name = '') {
  const m = name.match(/^gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/i);
  if (m) {
    return parseFloat(m[1]) * 10 + (m[2] ? 0 : 1);
  }
  const anyVer = name.match(/(\d+(?:\.\d+)?)/);
  return anyVer ? parseFloat(anyVer[1]) : 0;
}

async function discoverAvailableModels(apiKey) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey.trim())}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const models = (data?.models || [])
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          /gemini/i.test(m.name) &&
          !/embedding|imagen|veo|tts|audio|live|robotics|omni|computer|deep-research|exp/i.test(
            m.name
          )
      )
      .map((m) => m.name.replace(/^models\//, ''));

    // Prioritize standard numbered flash & flash-lite models by version descending
    models.sort((a, b) => {
      const aFlash = /flash/i.test(a) ? 1 : 0;
      const bFlash = /flash/i.test(b) ? 1 : 0;
      if (aFlash !== bFlash) return bFlash - aFlash;
      const scoreDiff = extractModelVersionScore(b) - extractModelVersionScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      return b.localeCompare(a);
    });
    return models;
  } catch {
    return [];
  }
}

async function tryGenerateWithModel(apiKey, model, prompt, expectJson) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.65,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || `Gemini API returned ${res.status}`;
    const err = new Error(msg);
    err.isAuth = isAuthError(res.status, msg);
    throw err;
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }

  return expectJson ? JSON.parse(stripJsonFences(text)) : text.trim();
}

async function callGemini(apiKey, prompt, expectJson = false) {
  const initialCandidates = cachedWorkingModel
    ? [cachedWorkingModel, ...GEMINI_MODELS.filter((m) => m !== cachedWorkingModel)]
    : GEMINI_MODELS;

  let lastError = null;

  for (const model of initialCandidates) {
    try {
      const out = await tryGenerateWithModel(apiKey, model, prompt, expectJson);
      cachedWorkingModel = model;
      return out;
    } catch (err) {
      if (err.isAuth) throw err;
      lastError = err;
    }
  }

  // Fallback: auto-discover currently active standard Gemini models for this API key
  const discovered = await discoverAvailableModels(apiKey);
  const extraCandidates = discovered.filter((m) => !initialCandidates.includes(m)).slice(0, 6);

  for (const model of extraCandidates) {
    try {
      const out = await tryGenerateWithModel(apiKey, model, prompt, expectJson);
      cachedWorkingModel = model;
      return out;
    } catch (err) {
      if (err.isAuth) throw err;
      lastError = err;
    }
  }

  throw new Error(formatFriendlyGeminiError(lastError));
}

export async function testGeminiApiKey(apiKey) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) throw new Error('Please paste a Google Gemini API key first.');
  await callGemini(cleanKey, 'Reply with the single word: OK', false);
  return cachedWorkingModel || 'gemini-3.8-flash';
}

const STYLE_INSTRUCTIONS = {
  viral:
    'Angle: VIRAL HOOK. Open with a sharp, relatable truth or pattern-interrupt that makes readers stop scrolling. Use tight contrast and crisp white space.',
  tips:
    'Angle: ACTIONABLE TIPS. Open with a clear promise of practical value, then give numbered/bulleted steps anyone can apply today.',
  story:
    'Angle: CREATOR STORY. Open with a candid first-person realization or customer pain point, then share what actually solved it.',
};

export async function optimizeAllWithGemini(
  apiKey,
  { title, rawDraft, keyword, url, postStyle = 'viral', variation = 0 }
) {
  const cleanUrl = url || 'https://yoursite.com';
  const styleGuide = STYLE_INSTRUCTIONS[postStyle] || STYLE_INSTRUCTIONS.viral;

  const prompt = `You are an elite, practical SEO strategist and viral social media copywriter for small businesses and content creators.
Analyze EVERY word of the user's input below and write truly original, high-converting, human-sounding copy—NOT generic templates.

USER INPUT:
- Page URL: ${cleanUrl}
- Page Title: ${title || 'None provided'}
- Target Keyword: ${keyword || 'None provided'}
- Raw Draft / Pitch / Notes: ${rawDraft || 'None provided'}
- ${styleGuide}
- Creative Variation Seed: #${variation + 1} (if > 1, use a fresh hook and fresh framing while staying faithful to the topic)

STRICT QUALITY RULES:
1. ZERO robotic AI clichés: NEVER use "delve", "tapestry", "game-changer", "testament", "unlock the power", "in today's fast-paced world", "digital landscape", "elevate", "unleash", "seamlessly", "cutting-edge", "revolutionize", "moreover", "furthermore".
2. Every post must reflect the user's specific topic, brand/URL, and pitch words naturally.
3. "seoTitle": 50 to 58 characters (never over 58 chars), target keyword near the front, compelling & human.
4. "metaDescription": 140 to 154 characters (never over 154 chars), includes keyword naturally + clear benefit/CTA.
5. "headingsMarkdown": Clean Markdown (# H1, ## H2, ### H3 + short 2-3 sentence paragraphs) expanding cleanly on their draft.
6. "faqs": 3 to 4 realistic customer FAQs [{"q": "...", "a": "..."}] specific to this page/offer.
7. "linkedInPost":
   - First 2 lines MUST be a scroll-stopping hook before LinkedIn's "...see more" fold (under 140 chars total for the 2 lines).
   - Follow with short 1-sentence lines, generous spacing, 3 concrete takeaways specific to their topic, and a genuine closing question.
   - End with a short note saying the link is in the first comment (DO NOT put ${cleanUrl} inside linkedInPost).
8. "linkedInFirstComment": Friendly 1-line note + ${cleanUrl} + 3 relevant hashtags.
9. "whatsAppForward": Short, warm, natural WhatsApp message using *bold* sparingly, 2-3 crisp checkmark bullets, ${cleanUrl}, and a natural share prompt. Must read like a helpful human in a WhatsApp group, not an ad bot.
10. "xThread": Array of exactly 4 punchy tweets ("1/4 ...", "2/4 ...", "3/4 ...", "4/4 ..."), each strictly <= 265 characters. Put ${cleanUrl} only in tweet 4/4.
11. "seoScore": Integer 0-100 rating how strong the user's ORIGINAL input + topic fit is (honest, realistic).
12. "humanScore": Integer 0-100 rating how natural and fluff-free the original draft was (100 = very natural, lower if robotic).
13. "aiCoachFeedback": Array of 3 to 4 objects [{"label": "Short title", "why": "1-2 sentence plain-English explanation of why our SEO/copy fix boosts clicks or rankings for THEIR specific topic", "status": "pass" or "warn"}].

Return ONLY valid JSON matching those exact keys.`;

  return callGemini(apiKey, prompt, true);
}
