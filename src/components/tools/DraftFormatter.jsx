import { useMemo, useState } from 'react';
import { AlignLeft, Code2, Eye, FileText, Hash, RotateCcw, Sparkles } from 'lucide-react';
import { formatMessyDraft } from '../../utils/seoEngine';
import { enhanceDraftWithGemini } from '../../utils/geminiClient';
import CopyButton from '../CopyButton';
import SeoCoachPanel from '../SeoCoachPanel';

const SAMPLE_DRAFT = `Local SEO is super important if you own a neighborhood shop like a bakery, dental clinic, or salon because most people search on their phones when they are nearby and ready to buy. Many small business owners write a single long paragraph on their homepage without any headings or structure, which makes it hard for both visitors and Google to quickly see what services you offer. First, make sure your main headline clearly says what you do and which city you serve so customers know they are in the right place right away. Next, break your services into short sections with clear subheadings instead of hiding prices and booking details inside one giant wall of text. Also, remember to mention your target keyword naturally in your opening paragraph and once or twice in your subheadings, rather than repeating the exact same phrase ten times. Finally, add answers to common customer questions like parking, turnaround times, and pricing so local shoppers feel confident calling or booking with you today.`;

function parseMarkdownToResult(md, keyword) {
  const lines = md
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const blocks = lines.map((line) => {
    if (line.startsWith('### ')) return { type: 'h3', text: line.slice(4).trim() };
    if (line.startsWith('## ')) return { type: 'h2', text: line.slice(3).trim() };
    if (line.startsWith('# ')) return { type: 'h1', text: line.slice(2).trim() };
    return { type: 'p', text: line };
  });

  const html = blocks
    .map((b) => `<${b.type}>${b.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</${b.type}>`)
    .join('\n');

  const plainText = blocks.map((b) => b.text).join(' ');
  const baseEval = formatMessyDraft(plainText, keyword);

  return {
    ...baseEval,
    blocks,
    markdown: md,
    html,
  };
}

export default function DraftFormatter({ geminiSettings, onOpenSettings }) {
  const [rawText, setRawText] = useState(SAMPLE_DRAFT);
  const [keyword, setKeyword] = useState('local SEO');
  const [outputTab, setOutputTab] = useState('preview'); // 'preview' | 'markdown' | 'html'
  const [aiOverrideMd, setAiOverrideMd] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const formatted = useMemo(() => {
    if (aiOverrideMd) {
      return parseMarkdownToResult(aiOverrideMd, keyword);
    }
    return formatMessyDraft(rawText, keyword);
  }, [rawText, keyword, aiOverrideMd]);

  const handleInputChange = (val) => {
    setRawText(val);
    if (aiOverrideMd) setAiOverrideMd('');
  };

  const handleAiPolish = async () => {
    if (!rawText.trim()) return;
    if (!geminiSettings.enabled || !geminiSettings.apiKey) {
      onOpenSettings();
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const md = await enhanceDraftWithGemini(geminiSettings.apiKey, { rawText, keyword });
      setAiOverrideMd(md);
    } catch (err) {
      setAiOverrideMd('');
      setAiError(`Gemini error (${err.message}). Showing instant rule-based formatting instead.`);
    } finally {
      setAiLoading(false);
    }
  };

  const copyPayload =
    outputTab === 'html'
      ? formatted.html
      : formatted.markdown;

  const densityBadge =
    !keyword.trim()
      ? { text: 'No keyword set', cls: 'bg-slate-100 text-slate-600' }
      : formatted.stats.keywordDensity >= 0.6 && formatted.stats.keywordDensity <= 2.8
        ? { text: `${formatted.stats.keywordDensity}% (Ideal)`, cls: 'bg-emerald-100 text-emerald-700' }
        : formatted.stats.keywordDensity > 2.8
          ? { text: `${formatted.stats.keywordDensity}% (Too High)`, cls: 'bg-rose-100 text-rose-700' }
          : { text: `${formatted.stats.keywordDensity}% (Low)`, cls: 'bg-amber-100 text-amber-800' };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <AlignLeft className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Messy Draft to SEO Formatter
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-100 text-violet-700">
                H1–H3 Builder
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              Turn walls of text into clean H1–H3 sections, check keyword density, and copy HTML or Markdown.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setRawText(SAMPLE_DRAFT);
              setKeyword('local SEO');
              setAiOverrideMd('');
              setAiError('');
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            Load Sample
          </button>
          <button
            type="button"
            onClick={() => {
              setRawText('');
              setKeyword('');
              setAiOverrideMd('');
              setAiError('');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {/* Input Panel */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Target Keyword (Optional)
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="e.g., local SEO"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2">
                <span className="text-xs font-semibold text-slate-500">Keyword Density:</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${densityBadge.cls}`}>
                  {densityBadge.text}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Paste Raw Unformatted Draft
                </label>
                <span className="text-xs text-slate-500">{formatted.stats.wordCount} words</span>
              </div>
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="Paste a messy wall of text, rough notes, or an unformatted blog draft..."
                className="w-full px-3.5 py-3 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleAiPolish}
                disabled={aiLoading || !rawText.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {aiLoading
                    ? 'Structuring with Gemini...'
                    : geminiSettings.enabled && geminiSettings.apiKey
                      ? 'Polish Headings with Gemini AI'
                      : 'Optional: Unlock Gemini Headings'}
                </span>
              </button>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{formatted.stats.paragraphCount} paragraphs</span>
                <span>•</span>
                <span>{formatted.stats.headingCount} H1–H3 headings</span>
              </div>
            </div>

            {aiError && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {aiError}
              </p>
            )}
          </div>

          {/* Formatted Output Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
              <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setOutputTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    outputTab === 'preview' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Clean Preview
                </button>
                <button
                  type="button"
                  onClick={() => setOutputTab('markdown')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    outputTab === 'markdown' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Hash className="w-3.5 h-3.5" />
                  Markdown
                </button>
                <button
                  type="button"
                  onClick={() => setOutputTab('html')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    outputTab === 'html' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  HTML
                </button>
              </div>

              <div className="flex items-center gap-2">
                <CopyButton
                  text={formatted.markdown}
                  label="Copy Markdown"
                  variant={outputTab === 'html' ? 'secondary' : 'primary'}
                  size="sm"
                />
                <CopyButton
                  text={formatted.html}
                  label="Copy HTML"
                  variant={outputTab === 'html' ? 'primary' : 'secondary'}
                  size="sm"
                />
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {formatted.blocks.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <FileText className="w-8 h-8 mx-auto mb-2 opacity-60" />
                  <p className="text-sm font-medium">Paste text above to see your structured SEO output</p>
                </div>
              ) : outputTab === 'preview' ? (
                <article className="space-y-4">
                  {formatted.blocks.map((block, idx) => {
                    if (block.type === 'h1') {
                      return (
                        <div key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1 px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 text-[10px] font-extrabold uppercase shrink-0">
                            H1
                          </span>
                          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                            {block.text}
                          </h2>
                        </div>
                      );
                    }
                    if (block.type === 'h2') {
                      return (
                        <div key={idx} className="flex items-start gap-2.5 pt-2">
                          <span className="mt-1 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-extrabold uppercase shrink-0">
                            H2
                          </span>
                          <h3 className="text-lg font-bold text-slate-900 leading-snug">{block.text}</h3>
                        </div>
                      );
                    }
                    if (block.type === 'h3') {
                      return (
                        <div key={idx} className="flex items-start gap-2.5 pt-1">
                          <span className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase shrink-0">
                            H3
                          </span>
                          <h4 className="text-base font-bold text-slate-800 leading-snug">{block.text}</h4>
                        </div>
                      );
                    }
                    return (
                      <p key={idx} className="text-sm sm:text-[15px] text-slate-700 leading-relaxed pl-8">
                        {block.text}
                      </p>
                    );
                  })}
                </article>
              ) : (
                <div className="relative">
                  <pre className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed">
                    {copyPayload}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Score + SEO Coach */}
        <div className="lg:col-span-4 lg:sticky lg:top-22">
          <SeoCoachPanel
            score={formatted.score}
            scoreTitle="Structure & Readability"
            scoreSubtitle="H1–H3 & Density"
            checks={formatted.checks}
            extraMetric={{
              label: 'Keyword Uses',
              value: formatted.stats.keywordCount,
              hint: keyword.trim() ? `${formatted.stats.keywordDensity}% density` : 'No keyword',
            }}
          />
        </div>
      </div>
    </section>
  );
}
