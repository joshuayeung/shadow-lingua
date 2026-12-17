import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Mic,
  Plus,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Deck, LanguageId, PhraseItem, PracticeStats } from '../types/shadow';
import { LANGUAGES } from '../data/starterDecks';

interface DeckSidebarProps {
  decks: Deck[];
  selectedDeckId: string;
  selectedPhraseId: string;
  motherTongue: LanguageId;
  targetLanguage: LanguageId;
  filterNeedsPractice: boolean;
  stats: PracticeStats;
  recordedKeys: Set<string>;
  customAudioKeys: Set<string>;
  onSelectDeck: (deckId: string) => void;
  onSelectPhrase: (phraseId: string) => void;
  onToggleFilterNeedsPractice: () => void;
  onDeleteCustomDeck: (deckId: string) => void;
  onAddPhraseToDeck: (deck: Deck) => void;
}

export const DeckSidebar: React.FC<DeckSidebarProps> = ({
  decks,
  selectedDeckId,
  selectedPhraseId,
  motherTongue,
  targetLanguage,
  filterNeedsPractice,
  stats,
  recordedKeys,
  customAudioKeys,
  onSelectDeck,
  onSelectPhrase,
  onToggleFilterNeedsPractice,
  onDeleteCustomDeck,
  onAddPhraseToDeck,
}) => {
  const activeDeck = decks.find((d) => d.id === selectedDeckId) || decks[0];
  const needsSet = new Set(stats.needsPracticeIds);
  const masteredSet = new Set(stats.masteredIds);

  const visiblePhrases: PhraseItem[] = (activeDeck?.phrases || []).filter((p) => {
    if (filterNeedsPractice && !needsSet.has(p.id)) return false;
    return true;
  });

  return (
    <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-4">
      {/* Decks Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 shadow-sm">
        <div className="flex items-center justify-between mb-2.5 px-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Decks</span>
          </div>
          <span className="text-[11px] text-slate-400">{decks.length} total</span>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {decks.map((deck) => {
            const isActive = deck.id === activeDeck?.id;
            const compatible =
              deck.supportedLanguages.includes(motherTongue) &&
              deck.supportedLanguages.includes(targetLanguage);
            return (
              <div
                key={deck.id}
                className={`group flex items-center justify-between rounded-xl px-3 py-2 cursor-pointer border transition-all ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700/70'
                    : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
                onClick={() => onSelectDeck(deck.id)}
              >
                <div className="min-w-0 pr-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {deck.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <span>{deck.phrases.length} phrases</span>
                    {!compatible && (
                      <span className="text-amber-500">· partial pair</span>
                    )}
                  </div>
                </div>
                {deck.isCustom && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomDeck(deck.id);
                    }}
                    title="Delete custom deck"
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-500 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Phrases List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 shadow-sm flex-1 flex flex-col min-h-[280px]">
        <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Phrases ({visiblePhrases.length})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleFilterNeedsPractice}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                filterNeedsPractice
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              title="Filter to phrases marked Needs Practice"
            >
              <Star className={`w-3 h-3 ${filterNeedsPractice ? 'fill-amber-500' : ''}`} />
              <span>Needs Practice</span>
            </button>
            {activeDeck?.isCustom && (
              <button
                type="button"
                onClick={() => onAddPhraseToDeck(activeDeck)}
                className="p-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500"
                title="Add phrase to this custom deck"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1.5 overflow-y-auto max-h-[420px] pr-1">
          {visiblePhrases.length === 0 ? (
            <div className="text-center py-8 px-3 text-xs text-slate-500 dark:text-slate-400">
              {filterNeedsPractice
                ? 'No phrases marked "Needs Practice" in this deck yet.'
                : 'No phrases in this deck yet.'}
            </div>
          ) : (
            visiblePhrases.map((phrase, index) => {
              const isSelected = phrase.id === selectedPhraseId;
              const l1 = phrase.translations[motherTongue];
              const l2 = phrase.translations[targetLanguage];
              const recKey = `${phrase.id}::${targetLanguage}`;
              const hasRecording = recordedKeys.has(recKey);
              const hasCustomAudio = customAudioKeys.has(recKey);
              const isNeeds = needsSet.has(phrase.id);
              const isMastered = masteredSet.has(phrase.id);

              return (
                <button
                  key={phrase.id}
                  type="button"
                  onClick={() => onSelectPhrase(phrase.id)}
                  className={`w-full text-left rounded-xl px-3 py-2.5 border transition-all ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200/70 dark:border-slate-800/80 hover:border-indigo-400/50 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">
                        <span className={`mr-1.5 ${isSelected ? 'text-indigo-200' : 'text-slate-400'}`}>
                          {index + 1}.
                        </span>
                        {l1?.text || l2?.text || 'Untitled phrase'}
                      </div>
                      {!l2 && (
                        <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-amber-200' : 'text-amber-500'}`}>
                          Missing {LANGUAGES[targetLanguage].label} text
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {(hasCustomAudio || Boolean(l2?.audioUrl)) && (
                        <span
                          title={
                            hasCustomAudio
                              ? 'Custom native audio attached'
                              : 'Bundled neural voice MP3'
                          }
                        >
                          <Volume2
                            className={`w-3 h-3 ${
                              isSelected
                                ? 'text-emerald-200'
                                : hasCustomAudio
                                  ? 'text-emerald-500'
                                  : 'text-indigo-400'
                            }`}
                          />
                        </span>
                      )}
                      {hasRecording && (
                        <span title="Shadowing recording saved">
                          <Mic className={`w-3 h-3 ${isSelected ? 'text-indigo-200' : 'text-indigo-500'}`} />
                        </span>
                      )}
                      {isNeeds && (
                        <Star className={`w-3 h-3 fill-amber-400 text-amber-400`} />
                      )}
                      {isMastered && !isNeeds && (
                        <CheckCircle2 className={`w-3 h-3 ${isSelected ? 'text-emerald-200' : 'text-emerald-500'}`} />
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
};
