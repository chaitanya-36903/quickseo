import { useMemo, useState } from 'react';
import { ArrowRight, BotOff, CheckCircle2, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { analyzeAiFluff } from '../../utils/seoEngine';
import { humanizeWithGemini } from '../../utils/geminiClient';
import CopyButton from '../CopyButton';
import SeoCoachPanel from '../SeoCoachPanel';

const SAMPLE_AI_TEXT = `In today's fast-paced world, small businesses need to unlock the power of local search to stay ahead. Let's delve into why clean website copy is a true game-changer for your shop. Moreover, it is important to note that our cutting-edge approach seamlessly connects you with nearby shoppers. Furthermore, a clear homepage is a testament to your brand and helps you elevate your online presence in today's digital landscape.`;

export default function AiFluffStripper({ geminiSettings, onOpenSettings }) {
  const [inputText, setInputText] = useState(SAMPLE_AI_TEXT);
  const [customOutput, setCustomOutput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const analysis = useMemo(() => analyzeAiFluff(inputText), [inputText]);

  // Show either user-applied/AI output or live auto-cleaned preview
  const finalOutput = customOutput || analysis.cleanedText;
  const outputAnalysis = useMemo(() => analyzeAiFluff(finalOutput), [finalOutput]);

  const handleApplyAllToEditor = () => {
    if (!analysis.cleanedText) return;
    setInputText(analysis.cleanedText);
    setCustomOutput('');
    setAiError('');
  };

  const handleAiHumanize = async () => {
    if (!inputText.trim()) return;
    if (!geminiSettings.enabled || !geminiSettings.apiKey) {
      onOpenSettings();
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const rewritten = await humanizeWithGemini(geminiSettings.apiKey, inputText);
      setCustomOutput(rewritten);
    } catch (err) {
      setCustomOutput('');
      setAiError(`Gemini error (${err.message}). Showing built-in De-Robotizer rewrite instead.`);
    } finally {
      setAiLoading(false);
    }
  };

  // Build inline highlighted segments for original text
  const highlightedSegments = useMemo(() => {
    if (!inputText) return [];
    if (analysis.matches.length === 0) {
      return [{ type: 'text', content: inputText }];
    }
    const segments = [];
    let cursor = 0;
    for (const m of analysis.matches) {
      if (m.start > cursor) {
        segments.push({ type: 'text', content: inputText.slice(cursor, m.start) });
      }
      segments.push({ type: 'match', match: m });
      cursor = m.end;
    }
    if (cursor < inputText.length) {
      segments.push({ type: 'text', content: inputText.slice(cursor) });
    }
    return segments;
  }, [inputText, analysis.matches]);

  const humanColor =
    analysis.humanScore >= 80
      ? 'text-emerald-700 bg-emerald-100'
      : analysis.humanScore >= 55
        ? 'text-amber-800 bg-amber-100'
        : 'text-rose-700 bg-rose-100';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <BotOff className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                AI Fluff Stripper (De-Robotizer)
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                Human Score
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              Spot overused AI clichés, check your 0–100 Human Score, and replace robotic filler with clear copy.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setInputText(SAMPLE_AI_TEXT);
              setCustomOutput('');
              setAiError('');
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            Load AI Sample
          </button>
          <button
            type="button"
            onClick={() => {
              setInputText('');
              setCustomOutput('');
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
          {/* Input Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Paste Draft to Scan
              </label>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${humanColor}`}>
                  Human Score: {analysis.humanScore}/100
                </span>
                <span className="text-xs text-slate-500">{analysis.wordCount} words</span>
              </div>
            </div>

            <textarea
              rows={5}
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (customOutput) setCustomOutput('');
              }}
              placeholder="Paste AI-generated text or blog copy to detect robotic clichés..."
              className="w-full px-3.5 py-3 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleApplyAllToEditor}
                  disabled={analysis.matches.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Wand2 className="w-4 h-4" />
                  <span>Apply Clean Fixes ({analysis.matches.length})</span>
                </button>

                <button
                  type="button"
                  onClick={handleAiHumanize}
                  disabled={aiLoading || !inputText.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {aiLoading
                      ? 'Humanizing...'
                      : geminiSettings.enabled && geminiSettings.apiKey
                        ? 'Deep Humanize (Gemini)'
                        : 'Optional: Gemini Rewrite'}
                  </span>
                </button>
              </div>
            </div>

            {aiError && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {aiError}
              </p>
            )}
          </div>

          {/* Highlighted Clichés & Replacements */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">
                Detected Robotic Phrases ({analysis.matches.length})
              </h2>
              <span className="text-xs text-slate-500">Highlighted in amber/red with direct fixes below</span>
            </div>

            {inputText.trim() ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-sm leading-loose text-slate-800">
                {highlightedSegments.map((seg, i) =>
                  seg.type === 'text' ? (
                    <span key={i}>{seg.content}</span>
                  ) : (
                    <span
                      key={i}
                      title={`Replace with "${seg.match.replacement}" — ${seg.match.reason}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-rose-100 text-rose-800 font-semibold border border-rose-200"
                    >
                      <span className="line-through decoration-rose-400">{seg.match.matchedText}</span>
                      <ArrowRight className="w-3 h-3 text-emerald-700 shrink-0" />
                      <span className="text-emerald-800 font-bold">{seg.match.replacement}</span>
                    </span>
                  )
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">Nothing to scan yet.</p>
            )}

            {analysis.matches.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {analysis.matches.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {m.category}
                      </span>
                    </div>
                    <div className="flex items-center flex-wrap gap-1.5 text-xs">
                      <span className="font-semibold text-rose-700 line-through">"{m.matchedText}"</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-bold text-emerald-700">"{m.replacement}"</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug">{m.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Clean De-Robotized Output Card */}
          <div className="bg-white rounded-2xl border border-emerald-200 shadow-xs p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Clean, Human-Sounding Version</h2>
                  <p className="text-xs text-slate-500">
                    New Human Score:{' '}
                    <span className="font-bold text-emerald-700">{outputAnalysis.humanScore}/100</span>
                  </p>
                </div>
              </div>
              <CopyButton text={finalOutput} label="Copy Result" />
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/40 border border-emerald-200/60 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
              {finalOutput || 'Your clean human-sounding text will appear here.'}
            </div>
          </div>
        </div>

        {/* Right Column: Live SEO Score + SEO Coach */}
        <div className="lg:col-span-4 lg:sticky lg:top-22">
          <SeoCoachPanel
            score={analysis.seoScore}
            scoreTitle="Authenticity & SEO"
            scoreSubtitle="Human-First Rules"
            checks={analysis.checks}
            extraMetric={{
              label: 'Human Score',
              value: `${analysis.humanScore}/100`,
              hint: `${analysis.matches.length} AI clichés found`,
            }}
          />
        </div>
      </div>
    </section>
  );
}
