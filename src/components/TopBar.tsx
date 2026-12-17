import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Flame,
  Headphones,
  Moon,
  Plus,
  Sun,
  Volume2,
} from 'lucide-react';
import { LANGUAGE_LIST } from '../data/starterDecks';
import { AppSettings, LanguageId, PracticeStats } from '../types/shadow';
import { VoiceDiagnostic } from '../lib/audio';

interface TopBarProps {
  settings: AppSettings;
  stats: PracticeStats;
  diagnostics: Record<LanguageId, VoiceDiagnostic>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenDiagnostics: () => void;
  onOpenNewDeck: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  settings,
  stats,
  diagnostics,
  onUpdateSettings,
  onOpenDiagnostics,
  onOpenNewDeck,
}) => {
  const l1Missing = !diagnostics[settings.motherTongue]?.selectedVoice;
  const l2Missing = !diagnostics[settings.targetLanguage]?.selectedVoice;
  const hasVoiceWarning = l1Missing || l2Missing;

  const swapLanguages = () => {
    onUpdateSettings({
      motherTongue: settings.targetLanguage,
      targetLanguage: settings.motherTongue,
    });
  };

  return (
    <header className="border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
              EchoShadow
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              L1 → L2 → Shadow → A/B Studio
            </p>
          </div>
        </div>

        {/* Language Pair Selector */}
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/70">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] uppercase tracking-wider font-medium text-slate-500 dark:text-slate-400">
              L1
            </span>
            <select
              aria-label="Mother tongue"
              value={settings.motherTongue}
              onChange={(e) => {
                const next = e.target.value as LanguageId;
                if (next === settings.targetLanguage) {
                  swapLanguages();
                } else {
                  onUpdateSettings({ motherTongue: next });
                }
              }}
              className="bg-transparent text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
            >
              {LANGUAGE_LIST.map((lang) => (
                <option key={lang.id} value={lang.id} className="bg-white dark:bg-slate-900">
                  {lang.label} ({lang.nativeLabel})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={swapLanguages}
            title="Swap Mother Tongue & Target Language"
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] uppercase tracking-wider font-medium text-indigo-600 dark:text-indigo-400">
              L2
            </span>
            <select
              aria-label="Target language"
              value={settings.targetLanguage}
              onChange={(e) => {
                const next = e.target.value as LanguageId;
                if (next === settings.motherTongue) {
                  swapLanguages();
                } else {
                  onUpdateSettings({ targetLanguage: next });
                }
              }}
              className="bg-transparent text-sm font-semibold text-indigo-700 dark:text-indigo-300 focus:outline-none cursor-pointer"
            >
              {LANGUAGE_LIST.map((lang) => (
                <option key={lang.id} value={lang.id} className="bg-white dark:bg-slate-900">
                  {lang.label} ({lang.nativeLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-medium"
            title="Completed shadowing loops"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{stats.totalCompletedLoops} loops</span>
          </div>

          <button
            type="button"
            onClick={onOpenDiagnostics}
            className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              hasVoiceWarning
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
            title="Inspect browser TTS voices"
          >
            {hasVoiceWarning ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span>Voices</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewDeck}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom Deck</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            aria-label="Toggle color theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
