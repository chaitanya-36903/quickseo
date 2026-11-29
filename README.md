# QuickSEO — AI SEO & Share Assistant for Small Businesses and Creators

A 100% free, zero-login, client-side React + Tailwind CSS web application that solves the **"Publish & Pray" Gap**: fixing cut-off Google & WhatsApp snippets, structuring messy drafts, stripping robotic AI clichés, and generating platform-native LinkedIn, WhatsApp, and X (Twitter) posts in seconds.

## Features

1. **10-Second Input + Live URL Fetch (`urlFetcher.js`)**
   - Paste any URL (`Fetch` or auto-fetch on paste) to pull live page title & description, or enter a Title, Target Keyword, and Raw Draft / 3-line pitch.
2. **Tab 1 — SEO & Share Fixer**
   - Optimizes SEO Title (`50–60` chars, `<= 575px`) and Meta Description (`140–155` chars, `<= 900px`) with real-time pixel-width and character checks.
   - Live **Google Mobile**, **WhatsApp Share**, and optional **Desktop** previews.
   - Generates clean **H1–H3 Headings** (Markdown/HTML) and **3–4 Customer FAQs**.
3. **Tab 2 — 1-Click Distribution Pack**
   - Word- and domain-adaptive social writer (`seoEngine.js`) generating:
     - **LinkedIn Post** with a 2-line hook before the `...see more` fold + separate **First Comment** with link & hashtags.
     - **WhatsApp Forward** formatted with `*bold*` text for groups & status updates.
     - **X (Twitter) Mini-Thread** (4 punchy tweets, zero AI clichés).
   - Switch between **Viral Hook**, **Actionable Tips**, and **Creator Story** angles or click **Rewrite Angle**, with **Copy Text** buttons below every post.
4. **Tab 3 — Rule-Based SEO Score & AI Coach**
   - Real-time `0–100` circular SVG score gauge + **Human Tone Score** (AI cliché check).
   - Plain-English **AI SEO Coach** explaining why each fix improves clicks and rankings.
5. **Optional Free Gemini API Key**
   - Runs 100% offline/client-side without any API key; optionally add a free Google Gemini key in **Free AI Key** settings (`localStorage` only).

## Run Locally

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Build production bundle in `dist/`
- `npm run lint` — Run Oxlint checks
