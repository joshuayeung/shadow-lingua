import { useCallback, useEffect, useMemo, useState } from 'react';
import { STARTER_DECKS } from './data/starterDecks';
import { buildVoiceDiagnostics, resolveAudioUrl, VoiceDiagnostic } from './lib/audio';
import {
  getChapterAudio,
  listCustomReferenceAudioKeys,
  listRecordedPhraseKeys,
  loadCustomDecks,
  loadSettings,
  loadStats,
  saveCustomDecks,
  saveSettings,
  saveStats,
} from './lib/storage';
import { AppSettings, ChapterAudioEntry, Deck, LanguageId, PracticeStats } from './types/shadow';
import { TopBar } from './components/TopBar';
import { DeckSidebar } from './components/DeckSidebar';
import { StudioPlayer } from './components/StudioPlayer';
import { VoiceDiagnosticsModal } from './components/VoiceDiagnosticsModal';
import { DeckModal } from './components/DeckModal';
import { ChapterAudioModal } from './components/ChapterAudioModal';

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customDecks, setCustomDecks] = useState<Deck[]>(() => loadCustomDecks());
  const [stats, setStats] = useState<PracticeStats>(() => loadStats());

  const decks = useMemo(() => [...STARTER_DECKS, ...customDecks], [customDecks]);

  const [selectedDeckId, setSelectedDeckId] = useState<string>(() => STARTER_DECKS[0].id);
  const [selectedPhraseId, setSelectedPhraseId] = useState<string>(
    () => STARTER_DECKS[0].phrases[0].id
  );
  const [filterNeedsPractice, setFilterNeedsPractice] = useState(false);

  const [recordedKeys, setRecordedKeys] = useState<Set<string>>(() => new Set());
  const [customAudioKeys, setCustomAudioKeys] = useState<Set<string>>(() => new Set());
  const [offlineAudioStatus, setOfflineAudioStatus] = useState<{
    cached: number;
    total: number;
    state: 'preparing' | 'ready' | 'error';
  } | null>(null);
  const [diagnostics, setDiagnostics] = useState<Record<LanguageId, VoiceDiagnostic>>(() =>
    buildVoiceDiagnostics(settings.preferredVoices)
  );

  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [isDeckModalOpen, setIsDeckModalOpen] = useState(false);
  const [isChapterAudioOpen, setIsChapterAudioOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [chapterAudio, setChapterAudio] = useState<ChapterAudioEntry | null>(null);

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Listen for async speechSynthesis voice loading
  useEffect(() => {
    const refresh = () => {
      setDiagnostics(buildVoiceDiagnostics(settings.preferredVoices));
    };
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refresh);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', refresh);
      };
    }
  }, [settings.preferredVoices]);

  // Load recorded & custom reference audio keys from IndexedDB on mount
  useEffect(() => {
    listRecordedPhraseKeys().then(setRecordedKeys);
    listCustomReferenceAudioKeys().then(setCustomAudioKeys);
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

    const audioUrls = [
      ...new Set(
        STARTER_DECKS.flatMap((deck) =>
          deck.phrases.flatMap((phrase) =>
            Object.values(phrase.translations)
              .map((translation) => translation?.audioUrl)
              .filter((url): url is string => Boolean(url))
              .map(resolveAudioUrl)
          )
        )
      ),
    ];

    const handleOfflineProgress = (event: MessageEvent) => {
      const message = event.data as {
        type?: string;
        cached?: number;
        total?: number;
        failed?: number;
      };
      if (message.type === 'OFFLINE_CACHE_PROGRESS') {
        setOfflineAudioStatus({
          cached: message.cached ?? 0,
          total: message.total ?? audioUrls.length,
          state: 'preparing',
        });
      } else if (message.type === 'OFFLINE_CACHE_COMPLETE') {
        setOfflineAudioStatus({
          cached: message.cached ?? 0,
          total: message.total ?? audioUrls.length,
          state: message.failed ? 'error' : 'ready',
        });
      }
    };

    navigator.serviceWorker.addEventListener('message', handleOfflineProgress);
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        setOfflineAudioStatus({ cached: 0, total: audioUrls.length, state: 'preparing' });
        registration.active?.postMessage({ type: 'PRECACHE_AUDIO', urls: audioUrls });
      })
      .catch((error: unknown) => {
        console.error('Unable to prepare offline study audio:', error);
        setOfflineAudioStatus({ cached: 0, total: audioUrls.length, state: 'error' });
      });

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleOfflineProgress);
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === selectedDeckId) || decks[0],
    [decks, selectedDeckId]
  );

  // Load chapter MP3 slices for active deck + target language
  useEffect(() => {
    if (!activeDeck) {
      setChapterAudio(null);
      return;
    }
    let cancelled = false;
    getChapterAudio(activeDeck.id, settings.targetLanguage).then((entry) => {
      if (!cancelled) setChapterAudio(entry);
    });
    return () => {
      cancelled = true;
    };
  }, [activeDeck, settings.targetLanguage]);

  const visiblePhrases = useMemo(() => {
    const needs = new Set(stats.needsPracticeIds);
    return (activeDeck?.phrases || []).filter((p) => {
      if (filterNeedsPractice && !needs.has(p.id)) return false;
      return true;
    });
  }, [activeDeck, filterNeedsPractice, stats.needsPracticeIds]);

  const currentPhraseIndex = useMemo(() => {
    const idx = visiblePhrases.findIndex((p) => p.id === selectedPhraseId);
    return idx >= 0 ? idx : 0;
  }, [visiblePhrases, selectedPhraseId]);

  const activePhrase = visiblePhrases[currentPhraseIndex] || null;

  const handleSelectDeck = useCallback(
    (deckId: string) => {
      const target = decks.find((d) => d.id === deckId);
      if (!target) return;
      setSelectedDeckId(deckId);
      if (target.phrases[0]) {
        setSelectedPhraseId(target.phrases[0].id);
      }
      // Auto-align target language if current target isn't in the newly picked deck
      if (!target.supportedLanguages.includes(settings.targetLanguage)) {
        updateSettings({ targetLanguage: target.defaultTargetLanguage });
      }
    },
    [decks, settings.targetLanguage, updateSettings]
  );

  const handleNextPhrase = useCallback(() => {
    if (visiblePhrases.length === 0) return;
    const nextIdx = (currentPhraseIndex + 1) % visiblePhrases.length;
    setSelectedPhraseId(visiblePhrases[nextIdx].id);
  }, [currentPhraseIndex, visiblePhrases]);

  const handlePrevPhrase = useCallback(() => {
    if (visiblePhrases.length === 0) return;
    const prevIdx = (currentPhraseIndex - 1 + visiblePhrases.length) % visiblePhrases.length;
    setSelectedPhraseId(visiblePhrases[prevIdx].id);
  }, [currentPhraseIndex, visiblePhrases]);

  const handleToggleNeedsPractice = useCallback((phraseId: string) => {
    setStats((prev) => {
      const exists = prev.needsPracticeIds.includes(phraseId);
      const needsPracticeIds = exists
        ? prev.needsPracticeIds.filter((id) => id !== phraseId)
        : [...prev.needsPracticeIds, phraseId];
      const next = { ...prev, needsPracticeIds };
      saveStats(next);
      return next;
    });
  }, []);

  const handleToggleMastered = useCallback((phraseId: string) => {
    setStats((prev) => {
      const exists = prev.masteredIds.includes(phraseId);
      const masteredIds = exists
        ? prev.masteredIds.filter((id) => id !== phraseId)
        : [...prev.masteredIds, phraseId];
      const next = { ...prev, masteredIds };
      saveStats(next);
      return next;
    });
  }, []);

  const handleLoopCompleted = useCallback(() => {
    setStats((prev) => {
      const next: PracticeStats = {
        ...prev,
        totalCompletedLoops: prev.totalCompletedLoops + 1,
        lastPracticedAt: Date.now(),
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleRecordingSaved = useCallback((phraseId: string, targetLang: LanguageId) => {
    setRecordedKeys((prev) => {
      const next = new Set(prev);
      next.add(`${phraseId}::${targetLang}`);
      return next;
    });
  }, []);

  const handleCustomAudioChanged = useCallback(
    (phraseId: string, targetLang: LanguageId, exists: boolean) => {
      setCustomAudioKeys((prev) => {
        const next = new Set(prev);
        const key = `${phraseId}::${targetLang}`;
        if (exists) next.add(key);
        else next.delete(key);
        return next;
      });
    },
    []
  );

  const handleSaveCustomDeck = useCallback(
    (deck: Deck) => {
      setCustomDecks((prev) => {
        const idx = prev.findIndex((d) => d.id === deck.id);
        const next = idx >= 0 ? prev.map((d) => (d.id === deck.id ? deck : d)) : [...prev, deck];
        saveCustomDecks(next);
        return next;
      });
      setSelectedDeckId(deck.id);
      if (deck.phrases.length > 0) {
        setSelectedPhraseId(deck.phrases[deck.phrases.length - 1].id);
      }
      if (!deck.supportedLanguages.includes(settings.targetLanguage)) {
        updateSettings({ targetLanguage: deck.defaultTargetLanguage });
      }
    },
    [settings.targetLanguage, updateSettings]
  );

  const handleDeleteCustomDeck = useCallback(
    (deckId: string) => {
      setCustomDecks((prev) => {
        const next = prev.filter((d) => d.id !== deckId);
        saveCustomDecks(next);
        return next;
      });
      if (selectedDeckId === deckId) {
        setSelectedDeckId(STARTER_DECKS[0].id);
        setSelectedPhraseId(STARTER_DECKS[0].phrases[0].id);
      }
    },
    [selectedDeckId]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <TopBar
        settings={settings}
        stats={stats}
        diagnostics={diagnostics}
        onUpdateSettings={updateSettings}
        onOpenDiagnostics={() => setIsDiagnosticsOpen(true)}
        onOpenNewDeck={() => {
          setEditingDeck(null);
          setIsDeckModalOpen(true);
        }}
      />

      {offlineAudioStatus && (
        <div
          role="status"
          className={`px-4 py-2 text-center text-sm ${
            offlineAudioStatus.state === 'ready'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              : offlineAudioStatus.state === 'error'
                ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
          }`}
        >
          {offlineAudioStatus.state === 'ready'
            ? 'Ready for offline use. Built-in study audio is saved on this device.'
            : offlineAudioStatus.state === 'error'
              ? 'Offline audio could not be fully saved. Reconnect and reload to try again.'
              : `Preparing offline audio: ${offlineAudioStatus.cached}/${offlineAudioStatus.total}. Keep this page open until ready.`}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 flex flex-col lg:flex-row gap-6">
        <DeckSidebar
          decks={decks}
          selectedDeckId={activeDeck?.id || ''}
          selectedPhraseId={activePhrase?.id || ''}
          motherTongue={settings.motherTongue}
          targetLanguage={settings.targetLanguage}
          filterNeedsPractice={filterNeedsPractice}
          stats={stats}
          recordedKeys={recordedKeys}
          customAudioKeys={customAudioKeys}
          onSelectDeck={handleSelectDeck}
          onSelectPhrase={setSelectedPhraseId}
          onToggleFilterNeedsPractice={() => setFilterNeedsPractice((v) => !v)}
          onDeleteCustomDeck={handleDeleteCustomDeck}
          onAddPhraseToDeck={(deck) => {
            setEditingDeck(deck);
            setIsDeckModalOpen(true);
          }}
        />

        <StudioPlayer
          phrase={activePhrase}
          phraseIndex={currentPhraseIndex}
          totalPhrases={visiblePhrases.length}
          settings={settings}
          diagnostics={diagnostics}
          chapterAudio={chapterAudio}
          isNeedsPractice={activePhrase ? stats.needsPracticeIds.includes(activePhrase.id) : false}
          isMastered={activePhrase ? stats.masteredIds.includes(activePhrase.id) : false}
          onUpdateSettings={updateSettings}
          onNextPhrase={handleNextPhrase}
          onPrevPhrase={handlePrevPhrase}
          onToggleNeedsPractice={handleToggleNeedsPractice}
          onToggleMastered={handleToggleMastered}
          onLoopCompleted={handleLoopCompleted}
          onRecordingSaved={handleRecordingSaved}
          onCustomAudioChanged={handleCustomAudioChanged}
          onOpenChapterSlicer={() => setIsChapterAudioOpen(true)}
        />
      </main>

      <VoiceDiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
        diagnostics={diagnostics}
        settings={settings}
        onUpdateSettings={updateSettings}
      />

      <DeckModal
        isOpen={isDeckModalOpen}
        onClose={() => setIsDeckModalOpen(false)}
        existingDeck={editingDeck}
        defaultTargetLanguage={settings.targetLanguage}
        onSaveDeck={handleSaveCustomDeck}
      />

      <ChapterAudioModal
        isOpen={isChapterAudioOpen}
        onClose={() => setIsChapterAudioOpen(false)}
        deck={activeDeck || null}
        targetLanguage={settings.targetLanguage}
        onChapterAudioUpdated={setChapterAudio}
      />
    </div>
  );
}

export default App;
