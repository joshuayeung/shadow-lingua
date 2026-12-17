import React, { useEffect, useState } from 'react';
import { Plus, Upload, X } from 'lucide-react';
import { Deck, LanguageId, PhraseItem } from '../types/shadow';
import { LANGUAGES } from '../data/starterDecks';

interface DeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingDeck?: Deck | null;
  defaultTargetLanguage: LanguageId;
  onSaveDeck: (deck: Deck) => void;
}

export const DeckModal: React.FC<DeckModalProps> = ({
  isOpen,
  onClose,
  existingDeck,
  defaultTargetLanguage,
  onSaveDeck,
}) => {
  const [title, setTitle] = useState(existingDeck?.title || '');
  const [targetLang, setTargetLang] = useState<LanguageId>(
    existingDeck?.defaultTargetLanguage ||
      (defaultTargetLanguage === 'yue' ? 'en' : defaultTargetLanguage)
  );
  const [yueText, setYueText] = useState('');
  const [yueJyutping, setYueJyutping] = useState('');
  const [targetText, setTargetText] = useState('');
  const [targetNiqqud, setTargetNiqqud] = useState('');
  const [targetPhonetic, setTargetPhonetic] = useState('');
  const [note, setNote] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkLines, setBulkLines] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTitle(existingDeck?.title || '');
    setTargetLang(
      existingDeck?.defaultTargetLanguage ||
        (defaultTargetLanguage === 'yue' ? 'en' : defaultTargetLanguage)
    );
    setYueText('');
    setYueJyutping('');
    setTargetText('');
    setTargetNiqqud('');
    setTargetPhonetic('');
    setNote('');
    setBulkLines('');
    setError('');
  }, [isOpen, existingDeck, defaultTargetLanguage]);

  if (!isOpen) return null;

  const isHebrewTarget = targetLang === 'he-mod' || targetLang === 'he-bib';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const deckTitle = title.trim() || 'My Custom Deck';
    const newPhrases: PhraseItem[] = [];

    if (bulkMode) {
      const lines = bulkLines
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        setError('Paste at least one line in format: Cantonese | Target | Phonetic (optional)');
        return;
      }
      lines.forEach((line, idx) => {
        const parts = line.split('|').map((p) => p.trim());
        const l1 = parts[0] || '';
        const l2 = parts[1] || '';
        const phon = parts[2] || '';
        if (!l1 || !l2) return;
        newPhrases.push({
          id: `custom-${Date.now()}-${idx}`,
          translations: {
            yue: { text: l1 },
            [targetLang]: {
              text: l2,
              textWithNiqqud: isHebrewTarget ? l2 : undefined,
              phonetic: phon || undefined,
            },
          },
        });
      });
      if (newPhrases.length === 0) {
        setError('Could not parse lines. Use: Cantonese | Target | Phonetic');
        return;
      }
    } else {
      if (!yueText.trim() || !targetText.trim()) {
        setError('Please enter both Mother Tongue (Cantonese) and Target Language text.');
        return;
      }
      newPhrases.push({
        id: `custom-${Date.now()}`,
        translations: {
          yue: {
            text: yueText.trim(),
            phonetic: yueJyutping.trim() || undefined,
          },
          [targetLang]: {
            text: targetText.trim(),
            textWithNiqqud: targetNiqqud.trim() || (isHebrewTarget ? targetText.trim() : undefined),
            phonetic: targetPhonetic.trim() || undefined,
            note: note.trim() || undefined,
          },
        },
      });
    }

    if (existingDeck) {
      onSaveDeck({
        ...existingDeck,
        title: deckTitle,
        phrases: [...existingDeck.phrases, ...newPhrases],
      });
    } else {
      onSaveDeck({
        id: `deck-${Date.now()}`,
        title: deckTitle,
        subtitle: `Cantonese ↔ ${LANGUAGES[targetLang].label}`,
        description: 'Custom user phrase deck saved locally in your browser.',
        supportedLanguages: ['yue', targetLang],
        defaultTargetLanguage: targetLang,
        isCustom: true,
        phrases: newPhrases,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {existingDeck ? `Add Phrase to "${existingDeck.title}"` : 'Create Custom Deck'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {!existingDeck && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Deck Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Psalm 23 / Cafe Phrases"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Target Language
                </label>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value as LanguageId)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="en">English</option>
                  <option value="he-mod">Modern Hebrew (עברית מודרנית)</option>
                  <option value="he-bib">Biblical Hebrew (עברית מקראית)</option>
                </select>
              </div>
            </div>
          )}

          {/* Mode switch */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <button
              type="button"
              onClick={() => setBulkMode(false)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                !bulkMode
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Single Phrase</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkMode(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                bulkMode
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Bulk Import (Pipe-separated)</span>
            </button>
          </div>

          {bulkMode ? (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                One phrase per line: <code>Cantonese | Target | Phonetic (optional)</code>
              </label>
              <textarea
                rows={6}
                value={bulkLines}
                onChange={(e) => setBulkLines(e.target.value)}
                placeholder={'你好！ | שָׁלוֹם! | Shalom!\n多謝你 | תּוֹדָה רַבָּה | Toda raba'}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Cantonese (L1) *
                  </label>
                  <input
                    type="text"
                    value={yueText}
                    onChange={(e) => setYueText(e.target.value)}
                    placeholder="唔好意思，請問..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Jyutping (optional)
                  </label>
                  <input
                    type="text"
                    value={yueJyutping}
                    onChange={(e) => setYueJyutping(e.target.value)}
                    placeholder="m4 hou2 ji3 si3..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {LANGUAGES[targetLang].label} Text *
                </label>
                <input
                  type="text"
                  dir={isHebrewTarget ? 'rtl' : 'ltr'}
                  value={targetText}
                  onChange={(e) => setTargetText(e.target.value)}
                  placeholder={isHebrewTarget ? 'שלום מה שלומך' : 'How are you doing?'}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {isHebrewTarget && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Hebrew with Niqqud (optional)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={targetNiqqud}
                    onChange={(e) => setTargetNiqqud(e.target.value)}
                    placeholder="שָׁלוֹם מַה שְּׁלוֹמְךָ"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 hebrew-text"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {LANGUAGES[targetLang].phoneticLabel} (optional)
                  </label>
                  <input
                    type="text"
                    value={targetPhonetic}
                    onChange={(e) => setTargetPhonetic(e.target.value)}
                    placeholder={isHebrewTarget ? 'Shalom ma shlomkha' : ''}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Context or grammar tip"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
            >
              {existingDeck ? 'Add Phrase(s)' : 'Create Deck'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
