import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { testGeminiApiKey } from '../utils/geminiClient';

export default function SettingsModal({ onClose, settings, onSave }) {
  const [apiKey, setApiKey] = useState(settings.apiKey || '');
  const [enabled, setEnabled] = useState(Boolean(settings.enabled));
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState({ status: 'idle', message: '' });

  const handleSave = (e) => {
    e.preventDefault();
    const trimmed = apiKey.trim();
    onSave({
      apiKey: trimmed,
      enabled: trimmed ? enabled : false,
    });
    onClose();
  };

  const handleTestAndSave = async () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setTestState({ status: 'error', message: 'Paste your Google Gemini API key above first.' });
      return;
    }
    setTesting(true);
    setTestState({ status: 'idle', message: '' });
    try {
      const modelUsed = await testGeminiApiKey(trimmed);
      setEnabled(true);
      onSave({ apiKey: trimmed, enabled: true });
      setTestState({
        status: 'ok',
        message: `Connected (${modelUsed})! Gemini AI is now active for posts, SEO scores, and coaching.`,
      });
    } catch (err) {
      setTestState({
        status: 'error',
        message: err?.message || 'Could not verify this key. Check that Gemini API is enabled.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleClear = () => {
    setApiKey('');
    setEnabled(false);
    setTestState({ status: 'idle', message: '' });
    onSave({ apiKey: '', enabled: false });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Google Gemini AI Settings</h2>
              <p className="text-xs text-slate-500">
                Upgrade posts, SEO scoring & coaching with your free Gemini key
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3.5 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-900 leading-relaxed">
              <p className="font-bold">Stored Only in Your Browser</p>
              <p className="mt-0.5 text-emerald-800">
                Your API key stays inside your browser’s localStorage and talks directly to Google’s Gemini API.
                Without a key, QuickSEO automatically falls back to its built-in browser engine.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
            <div>
              <p className="text-sm font-bold text-slate-900">Enable Gemini AI Mode</p>
              <p className="text-xs text-slate-500">
                Writes tailored LinkedIn/WhatsApp/X posts & gives deeper SEO scores
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                enabled ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                  enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="space-y-2">
            <label htmlFor="gemini-key-input" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Google Gemini API Key
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="gemini-key-input"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setApiKey(val);
                  setTestState({ status: 'idle', message: '' });
                  if (val.trim() && !enabled) setEnabled(true);
                }}
                placeholder="AIzaSy..."
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Get a free key in 30 seconds at{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline"
              >
                Google AI Studio
              </a>
              .
            </p>
          </div>

          {testState.status === 'ok' && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{testState.message}</span>
            </div>
          )}

          {testState.status === 'error' && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {testState.message}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClear}
              disabled={!apiKey && !settings.apiKey}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Key
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestAndSave}
                disabled={testing || !apiKey.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{testing ? 'Testing...' : 'Test & Save Key'}</span>
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
