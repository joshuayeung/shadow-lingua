import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, Volume2, X } from 'lucide-react';
import { LANGUAGES, LANGUAGE_LIST } from '../data/starterDecks';
import { AppSettings, LanguageId } from '../types/shadow';
import { speakText, VoiceDiagnostic } from '../lib/audio';

interface VoiceDiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  diagnostics: Record<LanguageId, VoiceDiagnostic>;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const SAMPLE_BY_LANG: Record<LanguageId, string> = {
  yue: '你好，我哋今日一齊練習講說話。',
  en: 'Hello, let us practice shadowing together today.',
  'he-mod': 'שלום, בוא נתאמן יחד היום.',
  'he-bib': 'שָׁלוֹם עֲלֵיכֶם',
};

export const VoiceDiagnosticsModal: React.FC<VoiceDiagnosticsModalProps> = ({
  isOpen,
  onClose,
  diagnostics,
  settings,
  onUpdateSettings,
}) => {
  const [testingLang, setTestingLang] = useState<LanguageId | null>(null);

  if (!isOpen) return null;

  const handleTest = async (langId: LanguageId) => {
    setTestingLang(langId);
    try {
      const rate = settings.targetSpeeds?.[langId] ?? (langId.startsWith('he') ? 0.65 : 1);
      await speakText(SAMPLE_BY_LANG[langId], langId, {
        rate,
        preferredVoiceUri: settings.preferredVoices[langId],
      });
    } catch {
      // ignore
    } finally {
      setTestingLang(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Volume2 className="w-5 h-5 text-indigo-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Browser TTS Voice Diagnostics
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Zero-key Web Speech API voices detected on your device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/50 p-3.5 text-xs text-indigo-900 dark:text-indigo-200 leading-relaxed">
            <strong>Tip for Cantonese &amp; Hebrew:</strong> Browser TTS uses your OS/browser speech
            packs (<code>zh-HK</code> for Cantonese, <code>he-IL</code> for Hebrew). If a voice is
            missing on your machine—or if you want authentic <strong>Biblical Hebrew</strong>{' '}
            cantillation/pronunciation—you can record or upload your own native reference audio for
            any phrase right inside the Studio Player!
          </div>

          <div className="space-y-3">
            {LANGUAGE_LIST.map((lang) => {
              const diag = diagnostics[lang.id];
              const available = diag?.availableVoices ?? [];
              const selectedUri =
                settings.preferredVoices[lang.id] || diag?.selectedVoice?.voiceURI || '';
              const hasVoice = Boolean(diag?.selectedVoice);

              return (
                <div
                  key={lang.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/60 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {hasVoice ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {lang.label}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        ({lang.nativeLabel} · {lang.bcp47})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 pl-6">
                      {hasVoice
                        ? `${available.length} matching voice(s) found`
                        : `No ${LANGUAGES[lang.id].bcp47} TTS voice detected. Install OS speech pack or attach custom phrase audio.`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pl-6 sm:pl-0">
                    {available.length > 0 && (
                      <select
                        value={selectedUri}
                        onChange={(e) =>
                          onUpdateSettings({
                            preferredVoices: {
                              ...settings.preferredVoices,
                              [lang.id]: e.target.value,
                            },
                          })
                        }
                        className="max-w-[200px] text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                      >
                        {available.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      disabled={!hasVoice || testingLang === lang.id}
                      onClick={() => handleTest(lang.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white transition-colors"
                    >
                      <Play className="w-3 h-3" />
                      <span>{testingLang === lang.id ? 'Playing…' : 'Test'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
