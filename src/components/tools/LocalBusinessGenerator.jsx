import { useMemo, useState } from 'react';
import { Code2, HelpCircle, MapPin, RotateCcw, Sparkles, Store } from 'lucide-react';
import { LOCAL_CATEGORIES, evaluateLocalKit, generateLocalSeoKit } from '../../utils/seoEngine';
import { enhanceLocalKitWithGemini } from '../../utils/geminiClient';
import CopyButton from '../CopyButton';
import SeoCoachPanel from '../SeoCoachPanel';

const PRESETS = [
  {
    label: 'Bakery',
    businessName: 'Crust & Crumb Bakery',
    category: 'Bakery & Cafe',
    city: 'Austin, TX',
    servicesText: 'artisan sourdough bread, custom birthday cakes, morning pastries',
    highlight: 'Baked fresh from scratch every morning at 6:30 AM',
  },
  {
    label: 'Salon',
    businessName: 'Glow Studio Salon',
    category: 'Hair & Beauty Salon',
    city: 'Seattle, WA',
    servicesText: 'balayage hair coloring, precision haircuts, keratin treatments',
    highlight: 'Eco-friendly products and complimentary consultations',
  },
  {
    label: 'Clinic',
    businessName: 'BrightSmile Family Dental',
    category: 'Dental & Medical Clinic',
    city: 'Denver, CO',
    servicesText: 'routine teeth cleanings, gentle pediatric dentistry, emergency tooth care',
    highlight: 'Same-week appointments and transparent insurance support',
  },
];

export default function LocalBusinessGenerator({ geminiSettings, onOpenSettings }) {
  const [businessName, setBusinessName] = useState(PRESETS[0].businessName);
  const [category, setCategory] = useState(PRESETS[0].category);
  const [city, setCity] = useState(PRESETS[0].city);
  const [servicesText, setServicesText] = useState(PRESETS[0].servicesText);
  const [highlight, setHighlight] = useState(PRESETS[0].highlight);
  const [showSchema, setShowSchema] = useState(false);

  const [aiKit, setAiKit] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const builtInKit = useMemo(
    () =>
      generateLocalSeoKit({
        businessName,
        category,
        city,
        servicesText,
        highlight,
      }),
    [businessName, category, city, servicesText, highlight]
  );

  const activeKit = useMemo(() => {
    if (!aiKit) return builtInKit;
    const services = servicesText
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const evalRes = evaluateLocalKit({
      bio: aiKit.bio || '',
      faqs: aiKit.faqs || [],
      name: businessName,
      loc: city,
      services,
    });
    const plainOutput = [
      `GOOGLE BUSINESS PROFILE DESCRIPTION (${(aiKit.bio || '').length}/750 chars)`,
      aiKit.bio || '',
      '',
      '5 READY-TO-PASTE CUSTOMER FAQs',
      ...(aiKit.faqs || []).flatMap((f, i) => [`Q${i + 1}: ${f.q}`, `A: ${f.a}`, '']),
    ].join('\n');
    const jsonLd = JSON.stringify(
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: (aiKit.faqs || []).map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      null,
      2
    );
    return {
      ...aiKit,
      plainOutput,
      jsonLd,
      ...evalRes,
    };
  }, [aiKit, builtInKit, businessName, city, servicesText]);

  const clearAiOverride = () => {
    if (aiKit) setAiKit(null);
    if (aiError) setAiError('');
  };

  const applyPreset = (preset) => {
    setBusinessName(preset.businessName);
    setCategory(preset.category);
    setCity(preset.city);
    setServicesText(preset.servicesText);
    setHighlight(preset.highlight);
    clearAiOverride();
  };

  const handleAiGenerate = async () => {
    if (!businessName.trim() || !city.trim() || !servicesText.trim()) return;
    if (!geminiSettings.enabled || !geminiSettings.apiKey) {
      onOpenSettings();
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const res = await enhanceLocalKitWithGemini(geminiSettings.apiKey, {
        businessName,
        category,
        city,
        services: servicesText,
        highlight,
      });
      if (res?.bio && Array.isArray(res?.faqs)) {
        setAiKit({ bio: res.bio, faqs: res.faqs.slice(0, 5) });
      }
    } catch (err) {
      setAiKit(null);
      setAiError(`Gemini error (${err.message}). Using smart built-in local templates instead.`);
    } finally {
      setAiLoading(false);
    }
  };

  const faqsPlainText = activeKit.faqs
    .map((f, idx) => `Q${idx + 1}: ${f.q}\nA: ${f.a}`)
    .join('\n\n');

  const bioLen = activeKit.bio.length;
  const bioPct = Math.min(100, Math.round((bioLen / 750) * 100));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Local Business FAQ & Bio Generator
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                Google Maps SEO
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              Enter your shop details to get a keyword-rich Google Business bio and 5 customer FAQs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              Try {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setBusinessName('');
              setCity('');
              setServicesText('');
              setHighlight('');
              clearAiOverride();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {/* Business Input Form */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Business Name
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => {
                    setBusinessName(e.target.value);
                    clearAiOverride();
                  }}
                  placeholder="e.g., Crust & Crumb Bakery"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Business Category
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    clearAiOverride();
                  }}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                >
                  {LOCAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  City / Neighborhood
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      clearAiOverride();
                    }}
                    placeholder="e.g., Austin, TX"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  What Makes You Unique (Optional)
                </label>
                <input
                  type="text"
                  value={highlight}
                  onChange={(e) => {
                    setHighlight(e.target.value);
                    clearAiOverride();
                  }}
                  placeholder="e.g., Family-owned, same-day appointments"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                2–3 Key Services <span className="font-normal text-slate-400 normal-case">(comma-separated)</span>
              </label>
              <input
                type="text"
                value={servicesText}
                onChange={(e) => {
                  setServicesText(e.target.value);
                  clearAiOverride();
                }}
                placeholder="e.g., sourdough bread, custom birthday cakes, morning pastries"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleAiGenerate}
                disabled={aiLoading || !businessName.trim() || !city.trim() || !servicesText.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {aiLoading
                    ? 'Writing with Gemini...'
                    : geminiSettings.enabled && geminiSettings.apiKey
                      ? 'Write Custom Copy with Gemini AI'
                      : 'Optional: Unlock Gemini Local Copy'}
                </span>
              </button>

              <CopyButton text={activeKit.plainOutput} label="Copy Full Bio + FAQs" size="sm" />
            </div>

            {aiError && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {aiError}
              </p>
            )}
          </div>

          {/* Generated Google Business Bio */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Google Business Profile Description</h2>
                <p className="text-xs text-slate-500">
                  Optimized under Google’s 750-character limit ({bioLen}/750 chars)
                </p>
              </div>
              <CopyButton text={activeKit.bio} label="Copy Result" size="sm" />
            </div>

            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  bioLen > 750 ? 'bg-rose-500' : bioLen >= 350 ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                style={{ width: `${bioPct}%` }}
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-800 leading-relaxed">
              {activeKit.bio || 'Fill in your business name, city, and services above to generate your bio.'}
            </div>
          </div>

          {/* Generated 5 FAQs */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-amber-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">5 Ready-to-Paste Customer FAQs</h2>
                  <p className="text-xs text-slate-500">Great for your Google Business Q&A and website FAQ section</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSchema((s) => !s)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  {showSchema ? 'Hide Schema' : 'FAQ Schema'}
                </button>
                <CopyButton text={faqsPlainText} label="Copy 5 FAQs" variant="secondary" size="sm" />
              </div>
            </div>

            {activeKit.faqs.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">
                Enter your details above to generate 5 local customer FAQs.
              </p>
            ) : (
              <div className="space-y-3">
                {activeKit.faqs.map((faq, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4">
                    <p className="text-sm font-bold text-slate-900">
                      <span className="text-amber-600 mr-1.5">Q{idx + 1}.</span>
                      {faq.q}
                    </p>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{faq.a}</p>
                  </div>
                ))}
              </div>
            )}

            {showSchema && activeKit.jsonLd && (
              <div className="bg-slate-900 rounded-xl p-4 text-slate-100 mt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">Google FAQPage JSON-LD Schema</span>
                  <CopyButton text={activeKit.jsonLd} label="Copy JSON-LD" variant="secondary" size="sm" />
                </div>
                <pre className="text-xs font-mono text-amber-200 overflow-x-auto whitespace-pre-wrap">
                  {activeKit.jsonLd}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live SEO Score + SEO Coach */}
        <div className="lg:col-span-4 lg:sticky lg:top-22">
          <SeoCoachPanel
            score={activeKit.score}
            scoreTitle="Local SEO Readiness"
            scoreSubtitle="Maps & FAQ Score"
            checks={activeKit.checks}
            extraMetric={{
              label: 'GBP Bio Length',
              value: `${bioLen}`,
              hint: 'Max 750 chars',
            }}
          />
        </div>
      </div>
    </section>
  );
}
