// Optional client-side Gemini API enhancement (100% optional; app works offline/rule-based without it)

const STORAGE_KEY_API = 'quickseo_gemini_api_key';
const STORAGE_KEY_ENABLED = 'quickseo_gemini_enabled';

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

const STORAGE_KEY_MODEL = 'quickseo_gemini_model';

function getStoredWorkingModel() {
  try {
    return localStorage.getItem(STORAGE_KEY_MODEL) || null;
  } catch {
    return null;
  }
}

function setStoredWorkingModel(model) {
  cachedWorkingModel = model;
  try {
    if (model) localStorage.setItem(STORAGE_KEY_MODEL, model);
  } catch {
    // ignore
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 24000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Gemini request timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function tryGenerateWithModel(
  apiKey,
  model,
  { systemInstruction, prompt, responseSchema, expectJson, timeoutMs = 24000 }
) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const baseGenConfig = {
    temperature: 0.3,
    maxOutputTokens: expectJson ? 2200 : 64,
    thinkingConfig: { thinkingBudget: 0 },
    ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    ...(expectJson && responseSchema ? { responseSchema } : {}),
  };

  const makePayload = (genConfig) => ({
    ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: genConfig,
  });

  let res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(makePayload(baseGenConfig)),
    },
    timeoutMs
  );

  // If a model rejects thinkingConfig or responseSchema, retry cleanly without those optional flags
  if (!res.ok && res.status === 400) {
    const errText = await res.text().catch(() => '');
    if (/thinking|schema|responseSchema/i.test(errText)) {
      const strippedConfig = {
        temperature: 0.3,
        maxOutputTokens: expectJson ? 2200 : 64,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        ...(expectJson && responseSchema && !/schema|responseSchema/i.test(errText)
          ? { responseSchema }
          : {}),
      };
      res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(makePayload(strippedConfig)),
        },
        timeoutMs
      );
    } else {
      let parsedMsg = `Gemini API returned ${res.status}`;
      try {
        parsedMsg = JSON.parse(errText)?.error?.message || parsedMsg;
      } catch {
        // ignore
      }
      const err = new Error(parsedMsg);
      err.isAuth = isAuthError(res.status, parsedMsg);
      throw err;
    }
  }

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

async function callGemini(apiKey, options) {
  const stored = cachedWorkingModel || getStoredWorkingModel();
  const primaryList = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
  const initialCandidates = stored
    ? [stored, ...primaryList.filter((m) => m !== stored).slice(0, 1)]
    : primaryList;

  let lastError = null;

  for (const model of initialCandidates) {
    try {
      const out = await tryGenerateWithModel(apiKey, model, options);
      setStoredWorkingModel(model);
      return out;
    } catch (err) {
      if (err.isAuth) throw err;
      lastError = err;
    }
  }

  const discovered = await discoverAvailableModels(apiKey);
  const extraCandidates = discovered.filter((m) => !initialCandidates.includes(m)).slice(0, 2);

  for (const model of extraCandidates) {
    try {
      const out = await tryGenerateWithModel(apiKey, model, options);
      setStoredWorkingModel(model);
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
  await callGemini(cleanKey, {
    prompt: 'Reply with the single word: OK',
    expectJson: false,
    timeoutMs: 8000,
  });
  return cachedWorkingModel || 'gemini-3.8-flash';
}

const ANGLE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    linkedInPost: { type: 'STRING' },
    linkedInFirstComment: { type: 'STRING' },
    whatsAppForward: { type: 'STRING' },
    xThread: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: ['linkedInPost', 'linkedInFirstComment', 'whatsAppForward', 'xThread'],
};

const OPTIMIZE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    seoTitle: { type: 'STRING' },
    metaDescription: { type: 'STRING' },
    directAnswer: { type: 'STRING' },
    headingsMarkdown: { type: 'STRING' },
    faqs: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          q: { type: 'STRING' },
          a: { type: 'STRING' },
        },
        required: ['q', 'a'],
      },
    },
    distributionAngles: {
      type: 'OBJECT',
      properties: {
        viral: ANGLE_SCHEMA,
        tips: ANGLE_SCHEMA,
        story: ANGLE_SCHEMA,
      },
      required: ['viral', 'tips', 'story'],
    },
    seoScore: { type: 'INTEGER' },
    humanScore: { type: 'INTEGER' },
    aiCoachFeedback: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          why: { type: 'STRING' },
          status: { type: 'STRING' },
        },
        required: ['label', 'why', 'status'],
      },
    },
  },
  required: [
    'seoTitle',
    'metaDescription',
    'directAnswer',
    'headingsMarkdown',
    'faqs',
    'distributionAngles',
    'seoScore',
    'humanScore',
    'aiCoachFeedback',
  ],
};

const GROUNDED_SYSTEM_INSTRUCTION = `You are a practical SEO editor and social copywriter for small businesses and creators.

STRICT ANTI-HALLUCINATION RULES (MANDATORY):
1. ONLY use facts, business names, products, services, locations, and details that are EXPLICITLY present in the user's input or fetched URL metadata.
2. NEVER invent statistics, percentages, customer counts, delivery times, prices, discounts, bank offers, app filters, ratings, menu items, opening hours, or fake backstories.
3. If the user gives only a short phrase (e.g., a shop name + city, or a 1-line tagline), keep the copy honest, clean, and appropriately general rather than fabricating unverified details.
4. NEVER use robotic AI clichés ("delve", "tapestry", "game-changer", "testament", "unlock the power", "in today's fast-paced world", "digital landscape", "elevate", "unleash", "seamlessly", "cutting-edge", "revolutionize", "moreover", "furthermore").
5. NEVER include industry jargon acronyms like "AEO", "GEO", "AIO", or "SXO" anywhere in your output.
6. Write clear, direct, structured copy designed to perform well in both standard search results and direct-answer search summaries.`;

export async function optimizeAllWithGemini(
  apiKey,
  { title, rawDraft, keyword, url, pageContext = '' }
) {
  const cleanUrl = url || 'https://yoursite.com';
  const boundedDraft = (rawDraft || '').trim().slice(0, 3500);
  const boundedContext = (pageContext || '').trim().slice(0, 1800);

  const prompt = `Generate the complete optimization package in ONE response based STRICTLY on the source facts below. Use ALL relevant informative details mentioned on the website/draft (offerings, features, programs, facts, location, key highlights, audience) across BOTH the SEO optimization outputs AND the social media posts.

SOURCE INPUT:
- Page URL: ${cleanUrl}
- Page Title (optional): ${title || 'Not provided — derive cleanly from URL/draft'}
- Target Keyword (optional): ${keyword || 'Not provided — infer main topic from URL/draft'}
- Website Info / Raw Draft:
${boundedDraft || 'Not provided'}
${boundedContext ? `\n- Additional Page Context:\n${boundedContext}` : ''}

OUTPUT REQUIREMENTS:
1. "seoTitle": 50–58 characters, target topic/keyword near the front, clear & clickable, no cut-off.
2. "metaDescription": 140–154 characters, grounded benefit summary built from the website info, no cut-off or dangling words.
3. "directAnswer": 2–3 crisp, factual sentences summarizing who/what this site is, what it specifically offers based on the extracted details, and who it helps (zero invented claims).
4. "headingsMarkdown": Clean Markdown (# H1, ## H2, ### H3 + informative 2–3 sentence paragraphs) incorporating the real sections and facts from the extracted website content.
5. "faqs": 3–4 realistic visitor FAQs [{"q": "...", "a": "..."}] directly answering real questions using the concrete facts found in the draft/context (never invent prices, hours, or guarantees not stated).
6. "distributionAngles": Generate ALL THREE angles upfront grounded in specific details from the Website Info / Raw Draft above:
   - "viral": Scroll-stopping contrast/insight hook (first 2 lines <= 135 chars before LinkedIn's fold), specific factual highlights from the website, closing question, no URL in LinkedIn body.
   - "tips": Actionable checklist/practical takeaways angle built from concrete items mentioned on the website.
   - "story": Candid, relatable perspective highlighting real facts/strengths from the source material (no invented anecdotes or fake dialogue).
   Each angle MUST include:
   - "linkedInPost": Hook + airy short lines highlighting concrete site details + closing question + note that link is in first comment (DO NOT place ${cleanUrl} inside linkedInPost).
   - "linkedInFirstComment": Short natural line + ${cleanUrl} + 3 relevant hashtags.
   - "whatsAppForward": Short, warm *bold*-formatted WhatsApp message highlighting real site specifics with checkmark points + ${cleanUrl}.
   - "xThread": Exactly 4 punchy tweets ("1/4 ...", "2/4 ...", "3/4 ...", "4/4 ..."), each <= 265 chars, sharing specific takeaways from the website, with ${cleanUrl} only in "4/4".
7. "seoScore": Integer 0–100 honestly rating the user's ORIGINAL input completeness and search readiness.
8. "humanScore": Integer 0–100 rating how natural and cliché-free the user's original draft is.
9. "aiCoachFeedback": 3–4 items [{"label": "...", "why": "plain-English reason why this helps clicks/ranking without jargon", "status": "pass" or "warn"}].`;

  return callGemini(apiKey, {
    systemInstruction: GROUNDED_SYSTEM_INSTRUCTION,
    prompt,
    responseSchema: OPTIMIZE_RESPONSE_SCHEMA,
    expectJson: true,
  });
}
