import { useState } from 'react';
import Navbar from './components/Navbar';
import PublishStudio from './components/PublishStudio';
import SettingsModal from './components/SettingsModal';
import { loadGeminiSettings, saveGeminiSettings } from './utils/geminiClient';

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [geminiSettings, setGeminiSettings] = useState(loadGeminiSettings);

  const handleSaveSettings = (next) => {
    saveGeminiSettings(next);
    setGeminiSettings(next);
  };

  const hasAiKey = Boolean(geminiSettings.enabled && geminiSettings.apiKey);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar onOpenSettings={() => setSettingsOpen(true)} hasAiKey={hasAiKey} />

      <div className="flex-1">
        <PublishStudio
          geminiSettings={geminiSettings}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </div>

      <footer className="border-t border-slate-200/80 bg-white py-4 px-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            <strong className="text-slate-700">QuickSEO</strong> — AI SEO & Share Assistant for Small Businesses and
            Creators
          </p>
          <p>100% free • Zero login • Runs in your browser</p>
        </div>
      </footer>

      {settingsOpen && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          settings={geminiSettings}
          onSave={handleSaveSettings}
        />
      )}
    </div>
  );
}
