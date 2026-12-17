export type LanguageId = 'yue' | 'en' | 'he-mod' | 'he-bib';

export interface LanguageMeta {
  id: LanguageId;
  label: string;
  nativeLabel: string;
  bcp47: string;
  fallbackBcp47: string[];
  dir: 'ltr' | 'rtl';
  phoneticLabel: string;
  supportsNiqqudToggle?: boolean;
  alwaysNiqqud?: boolean;
}

export interface PhraseTranslation {
  text: string;
  /** Hebrew with Niqqud vowel marks */
  textWithNiqqud?: string;
  /** Jyutping for Cantonese or phonetic transliteration for Hebrew */
  phonetic?: string;
  /** Optional bundled or static audio URL (e.g. neural MP3) */
  audioUrl?: string;
  note?: string;
}

export interface PhraseItem {
  id: string;
  translations: Partial<Record<LanguageId, PhraseTranslation>>;
  tags?: string[];
}

export interface Deck {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  supportedLanguages: LanguageId[];
  defaultTargetLanguage: LanguageId;
  isCustom?: boolean;
  phrases: PhraseItem[];
}

export type ShadowStep =
  | 'idle'
  | 'listening_l1'
  | 'listening_l2'
  | 'shadowing'
  | 'comparing'
  | 'ready_review';

export type PlaybackSpeed = 0.5 | 0.65 | 0.75 | 0.9 | 1 | 1.2;

export type SpeakingTimeMode = 'normal' | 'generous' | 'extra' | 'manual';

export interface AppSettings {
  motherTongue: LanguageId;
  targetLanguage: LanguageId;
  playbackSpeed: PlaybackSpeed;
  /** Per-target-language playback rate (lets Hebrew default slower for beginners) */
  targetSpeeds: Partial<Record<LanguageId, PlaybackSpeed>>;
  speakingTimeMode: SpeakingTimeMode;
  showJyutping: boolean;
  showModernNiqqud: boolean;
  showTransliteration: boolean;
  alwaysShowTargetText: boolean;
  handsFreeAutoAdvance: boolean;
  enableSttCheck: boolean;
  theme: 'dark' | 'light';
  /** Preferred speechSynthesis voiceURI per language code */
  preferredVoices: Partial<Record<LanguageId, string>>;
  /** Multiplier for echo recording window based on L2 audio duration */
  recordingWindowMultiplier: number;
}

export interface RecordingEntry {
  phraseId: string;
  targetLang: LanguageId;
  blob: Blob;
  durationMs: number;
  peaks: number[];
  sttTranscript?: string;
  updatedAt: number;
}

export interface CustomReferenceAudioEntry {
  /** Key: `${phraseId}::${langId}` */
  key: string;
  phraseId: string;
  langId: LanguageId;
  blob: Blob;
  durationMs: number;
  updatedAt: number;
}

export interface AudioSlice {
  startSec: number;
  endSec: number;
}

export interface ChapterAudioEntry {
  /** Key: `${deckId}::${langId}` */
  key: string;
  deckId: string;
  langId: LanguageId;
  fileName: string;
  blob: Blob;
  durationMs: number;
  slices: Record<string, AudioSlice>;
  updatedAt: number;
}

export interface PracticeStats {
  totalCompletedLoops: number;
  needsPracticeIds: string[];
  masteredIds: string[];
  lastPracticedAt?: number;
}
