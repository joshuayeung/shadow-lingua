import {
  AppSettings,
  ChapterAudioEntry,
  CustomReferenceAudioEntry,
  Deck,
  LanguageId,
  PracticeStats,
  RecordingEntry,
} from '../types/shadow';

const SETTINGS_KEY = 'echoshadow_settings_v1';
const CUSTOM_DECKS_KEY = 'echoshadow_custom_decks_v1';
const STATS_KEY = 'echoshadow_stats_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  motherTongue: 'yue',
  targetLanguage: 'en',
  playbackSpeed: 1,
  targetSpeeds: {
    yue: 1,
    en: 1,
    'he-mod': 0.65,
    'he-bib': 0.65,
  },
  speakingTimeMode: 'generous',
  showJyutping: true,
  showModernNiqqud: true,
  showTransliteration: true,
  alwaysShowTargetText: false,
  handsFreeAutoAdvance: false,
  enableSttCheck: true,
  theme: 'dark',
  preferredVoices: {},
  recordingWindowMultiplier: 2.5,
};

export const DEFAULT_STATS: PracticeStats = {
  totalCompletedLoops: 0,
  needsPracticeIds: [],
  masteredIds: [],
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      targetSpeeds: {
        ...DEFAULT_SETTINGS.targetSpeeds,
        ...(parsed?.targetSpeeds || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCustomDecks(): Deck[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomDecks(decks: Deck[]): void {
  try {
    localStorage.setItem(CUSTOM_DECKS_KEY, JSON.stringify(decks));
  } catch {
    // ignore
  }
}

export function loadStats(): PracticeStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveStats(stats: PracticeStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

// IndexedDB for voice recordings & custom native reference audio blobs
const DB_NAME = 'echoshadow_audio_db';
const DB_VERSION = 2;
const STORE_RECORDINGS = 'recordings';
const STORE_CUSTOM_REF = 'custom_refs';
const STORE_CHAPTER_AUDIO = 'chapter_audio';

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDINGS)) {
        db.createObjectStore(STORE_RECORDINGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CUSTOM_REF)) {
        db.createObjectStore(STORE_CUSTOM_REF, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_CHAPTER_AUDIO)) {
        db.createObjectStore(STORE_CHAPTER_AUDIO, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function recordingKey(phraseId: string, targetLang: LanguageId): string {
  return `${phraseId}::${targetLang}`;
}

export async function saveRecording(entry: RecordingEntry): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDINGS, 'readwrite');
    tx.objectStore(STORE_RECORDINGS).put({
      id: recordingKey(entry.phraseId, entry.targetLang),
      ...entry,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getRecording(
  phraseId: string,
  targetLang: LanguageId
): Promise<RecordingEntry | null> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_RECORDINGS, 'readonly');
      const req = tx.objectStore(STORE_RECORDINGS).get(recordingKey(phraseId, targetLang));
      req.onsuccess = () => resolve((req.result as RecordingEntry) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listRecordedPhraseKeys(): Promise<Set<string>> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_RECORDINGS, 'readonly');
      const req = tx.objectStore(STORE_RECORDINGS).getAllKeys();
      req.onsuccess = () => resolve(new Set((req.result as string[]) || []));
      req.onerror = () => resolve(new Set());
    });
  } catch {
    return new Set();
  }
}

export async function listCustomReferenceAudioKeys(): Promise<Set<string>> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_CUSTOM_REF, 'readonly');
      const req = tx.objectStore(STORE_CUSTOM_REF).getAllKeys();
      req.onsuccess = () => resolve(new Set((req.result as string[]) || []));
      req.onerror = () => resolve(new Set());
    });
  } catch {
    return new Set();
  }
}

export async function saveCustomReferenceAudio(
  entry: Omit<CustomReferenceAudioEntry, 'key'>
): Promise<void> {
  const db = await openAudioDb();
  const key = recordingKey(entry.phraseId, entry.langId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM_REF, 'readwrite');
    tx.objectStore(STORE_CUSTOM_REF).put({ key, ...entry });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCustomReferenceAudio(
  phraseId: string,
  langId: LanguageId
): Promise<CustomReferenceAudioEntry | null> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CUSTOM_REF, 'readonly');
      const req = tx.objectStore(STORE_CUSTOM_REF).get(recordingKey(phraseId, langId));
      req.onsuccess = () => resolve((req.result as CustomReferenceAudioEntry) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteCustomReferenceAudio(
  phraseId: string,
  langId: LanguageId
): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM_REF, 'readwrite');
    tx.objectStore(STORE_CUSTOM_REF).delete(recordingKey(phraseId, langId));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveChapterAudio(
  entry: Omit<ChapterAudioEntry, 'key'>
): Promise<void> {
  const db = await openAudioDb();
  const key = recordingKey(entry.deckId, entry.langId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHAPTER_AUDIO, 'readwrite');
    tx.objectStore(STORE_CHAPTER_AUDIO).put({ key, ...entry });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getChapterAudio(
  deckId: string,
  langId: LanguageId
): Promise<ChapterAudioEntry | null> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CHAPTER_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_CHAPTER_AUDIO).get(recordingKey(deckId, langId));
      req.onsuccess = () => resolve((req.result as ChapterAudioEntry) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteChapterAudio(
  deckId: string,
  langId: LanguageId
): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHAPTER_AUDIO, 'readwrite');
    tx.objectStore(STORE_CHAPTER_AUDIO).delete(recordingKey(deckId, langId));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
