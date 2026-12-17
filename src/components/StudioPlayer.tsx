import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Scissors,
  Square,
  Star,
  Upload,
  Volume2,
  Waves,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import {
  AppSettings,
  ChapterAudioEntry,
  CustomReferenceAudioEntry,
  LanguageId,
  PhraseItem,
  PlaybackSpeed,
  RecordingEntry,
  ShadowStep,
  SpeakingTimeMode,
} from '../types/shadow';
import { LANGUAGES } from '../data/starterDecks';
import { extractWaveformPeaksFromFile } from '../lib/helpers';
import {
  deleteCustomReferenceAudio,
  getCustomReferenceAudio,
  getRecording,
  saveCustomReferenceAudio,
  saveRecording,
} from '../lib/storage';
import {
  isSpeechRecognitionSupported,
  MicSession,
  playAudioBlob,
  playAudioUrl,
  playCueBeep,
  sleepAbortable,
  speakText,
  startMicRecording,
  stopSpeech,
  VoiceDiagnostic,
} from '../lib/audio';
import { WaveformBar } from './WaveformBar';

interface StudioPlayerProps {
  phrase: PhraseItem | null;
  phraseIndex: number;
  totalPhrases: number;
  settings: AppSettings;
  diagnostics: Record<LanguageId, VoiceDiagnostic>;
  chapterAudio: ChapterAudioEntry | null;
  isNeedsPractice: boolean;
  isMastered: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onNextPhrase: () => void;
  onPrevPhrase: () => void;
  onToggleNeedsPractice: (phraseId: string) => void;
  onToggleMastered: (phraseId: string) => void;
  onLoopCompleted: (phraseId: string) => void;
  onRecordingSaved: (phraseId: string, targetLang: LanguageId) => void;
  onCustomAudioChanged: (phraseId: string, targetLang: LanguageId, exists: boolean) => void;
  onOpenChapterSlicer: () => void;
}

const STEP_META: { id: ShadowStep; label: string; short: string }[] = [
  { id: 'listening_l1', label: '1. Mother Tongue', short: 'L1' },
  { id: 'listening_l2', label: '2. Target Phrase', short: 'L2' },
  { id: 'shadowing', label: '3. Echo Shadow', short: 'Shadow' },
  { id: 'comparing', label: '4. A/B Compare', short: 'Compare' },
];

export const StudioPlayer: React.FC<StudioPlayerProps> = ({
  phrase,
  phraseIndex,
  totalPhrases,
  settings,
  diagnostics,
  chapterAudio,
  isNeedsPractice,
  isMastered,
  onUpdateSettings,
  onNextPhrase,
  onPrevPhrase,
  onToggleNeedsPractice,
  onToggleMastered,
  onLoopCompleted,
  onRecordingSaved,
  onCustomAudioChanged,
  onOpenChapterSlicer,
}) => {
  const [step, setStep] = useState<ShadowStep>('idle');
  const [peekTarget, setPeekTarget] = useState(false);
  const [liveLevels, setLiveLevels] = useState<number[]>(Array(32).fill(0.08));
  const [remainingMs, setRemainingMs] = useState<number | null>(0);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [recording, setRecording] = useState<RecordingEntry | null>(null);
  const [customL2Audio, setCustomL2Audio] = useState<CustomReferenceAudioEntry | null>(null);
  const [activeCompareSource, setActiveCompareSource] = useState<'none' | 'l2' | 'user'>('none');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isRecordingCustomRef, setIsRecordingCustomRef] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const micSessionRef = useRef<MicSession | null>(null);
  const customRefMicRef = useRef<MicSession | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);

  const l1Lang = LANGUAGES[settings.motherTongue];
  const l2Lang = LANGUAGES[settings.targetLanguage];
  const l1Trans = phrase?.translations[settings.motherTongue];
  const l2Trans = phrase?.translations[settings.targetLanguage];
  const sttAvailable = isSpeechRecognitionSupported();
  const activeTargetSpeed: PlaybackSpeed =
    settings.targetSpeeds?.[settings.targetLanguage] ??
    (settings.targetLanguage.startsWith('he') ? 0.65 : settings.playbackSpeed);

  const setActiveTargetSpeed = useCallback(
    (spd: PlaybackSpeed) => {
      onUpdateSettings({
        playbackSpeed: spd,
        targetSpeeds: {
          ...(settings.targetSpeeds || {}),
          [settings.targetLanguage]: spd,
        },
      });
    },
    [onUpdateSettings, settings.targetLanguage, settings.targetSpeeds]
  );

  const stopActiveFlow = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    abortRef.current?.abort();
    abortRef.current = null;
    micSessionRef.current?.stop();
    micSessionRef.current = null;
    stopSpeech();
    setActiveCompareSource('none');
  }, []);

  // Load saved recording + custom L2 audio whenever phrase or target language changes
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopActiveFlow();
    };
  }, [stopActiveFlow]);

  useEffect(() => {
    stopActiveFlow();
    setStep('idle');
    setPeekTarget(false);
    setErrorMsg('');
    setLiveLevels(Array(32).fill(0.08));
    setRemainingMs(0);
    setElapsedMs(0);

    if (!phrase) {
      setRecording(null);
      setCustomL2Audio(null);
      return;
    }

    let cancelled = false;
    Promise.all([
      getRecording(phrase.id, settings.targetLanguage),
      getCustomReferenceAudio(phrase.id, settings.targetLanguage),
    ]).then(([rec, custom]) => {
      if (cancelled) return;
      setRecording(rec);
      setCustomL2Audio(custom);
      if (rec) {
        setStep('ready_review');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [phrase, settings.targetLanguage, stopActiveFlow]);

  const playTargetAudio = useCallback(
    async (signal: AbortSignal): Promise<number> => {
      if (!l2Trans) throw new Error('Missing target phrase text.');
      if (customL2Audio) {
        return await playAudioBlob(customL2Audio.blob, {
          rate: activeTargetSpeed,
          signal,
        });
      }
      const chapterSlice = phrase ? chapterAudio?.slices?.[phrase.id] : undefined;
      if (chapterAudio && chapterSlice && chapterSlice.endSec > chapterSlice.startSec) {
        return await playAudioBlob(chapterAudio.blob, {
          rate: activeTargetSpeed,
          startSec: chapterSlice.startSec,
          endSec: chapterSlice.endSec,
          signal,
        });
      }
      if (l2Trans.audioUrl) {
        return await playAudioUrl(l2Trans.audioUrl, {
          rate: activeTargetSpeed,
          signal,
        });
      }
      const res = await speakText(l2Trans.textWithNiqqud || l2Trans.text, settings.targetLanguage, {
        rate: activeTargetSpeed,
        preferredVoiceUri: settings.preferredVoices[settings.targetLanguage],
        signal,
      });
      return res.durationMs;
    },
    [
      activeTargetSpeed,
      chapterAudio,
      customL2Audio,
      l2Trans,
      phrase,
      settings.preferredVoices,
      settings.targetLanguage,
    ]
  );

  const playMotherTongueAudio = useCallback(
    async (signal: AbortSignal): Promise<number> => {
      if (!l1Trans) return 1000;
      if (l1Trans.audioUrl) {
        return await playAudioUrl(l1Trans.audioUrl, {
          rate: 1,
          signal,
        });
      }
      const res = await speakText(l1Trans.text, settings.motherTongue, {
        rate: 1,
        preferredVoiceUri: settings.preferredVoices[settings.motherTongue],
        signal,
      });
      return res.durationMs;
    },
    [l1Trans, settings.motherTongue, settings.preferredVoices]
  );

  const runFullShadowLoop = useCallback(async () => {
    if (!phrase || !l2Trans) return;
    stopActiveFlow();
    setErrorMsg('');

    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    try {
      // Step 1: Listen in Mother Tongue
      if (l1Trans) {
        setStep('listening_l1');
        await playMotherTongueAudio(signal);
        await sleepAbortable(380, signal);
      }

      // Step 2: Listen in Target Language
      setStep('listening_l2');
      const l2Duration = await playTargetAudio(signal);
      await sleepAbortable(580, signal);

      // Step 3: Echo Shadowing (Beep + generous/manual recording)
      setStep('shadowing');
      await playCueBeep(680, 0.11);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

      let windowMs: number | null = null;
      if (settings.speakingTimeMode === 'normal') {
        windowMs = Math.max(3500, Math.min(18000, Math.round(1500 + l2Duration * 2)));
      } else if (settings.speakingTimeMode === 'generous') {
        windowMs = Math.max(4800, Math.min(22000, Math.round(2200 + l2Duration * 2.5)));
      } else if (settings.speakingTimeMode === 'extra') {
        windowMs = Math.max(6500, Math.min(28000, Math.round(3000 + l2Duration * 3.5)));
      }
      setRemainingMs(windowMs);
      setElapsedMs(0);

      const session = await startMicRecording({
        maxDurationMs: windowMs,
        langBcp47: l2Lang.bcp47,
        enableStt: settings.enableSttCheck,
        onLiveLevel: (levels) => {
          if (isMountedRef.current) setLiveLevels(levels);
        },
        onTick: ({ elapsedMs: el, remainingMs: rem }) => {
          if (isMountedRef.current) {
            setElapsedMs(el);
            setRemainingMs(rem);
          }
        },
      });
      micSessionRef.current = session;

      const abortHandler = () => session.stop();
      signal.addEventListener('abort', abortHandler, { once: true });
      const recResult = await session.promise;
      signal.removeEventListener('abort', abortHandler);
      micSessionRef.current = null;

      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

      const newEntry: RecordingEntry = {
        phraseId: phrase.id,
        targetLang: settings.targetLanguage,
        blob: recResult.blob,
        durationMs: recResult.durationMs,
        peaks: recResult.peaks,
        sttTranscript: recResult.sttTranscript,
        updatedAt: Date.now(),
      };
      await saveRecording(newEntry);
      if (!isMountedRef.current) return;
      setRecording(newEntry);
      onRecordingSaved(phrase.id, settings.targetLanguage);

      // Step 4: A/B Compare (Target Language -> pause -> Your Recording)
      setStep('comparing');
      setActiveCompareSource('l2');
      await playTargetAudio(signal);
      await sleepAbortable(420, signal);

      setActiveCompareSource('user');
      await playAudioBlob(newEntry.blob, {
        rate: 1,
        signal,
      });
      setActiveCompareSource('none');

      onLoopCompleted(phrase.id);
      setStep('ready_review');

      if (settings.handsFreeAutoAdvance) {
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          onNextPhrase();
        }, 900);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Audio or microphone error. Please allow microphone access.';
      setErrorMsg(msg);
      setStep(recording ? 'ready_review' : 'idle');
    } finally {
      setActiveCompareSource('none');
    }
  }, [
    l1Trans,
    l2Lang.bcp47,
    l2Trans,
    onLoopCompleted,
    onNextPhrase,
    onRecordingSaved,
    phrase,
    playMotherTongueAudio,
    playTargetAudio,
    recording,
    settings.enableSttCheck,
    settings.handsFreeAutoAdvance,
    settings.speakingTimeMode,
    settings.targetLanguage,
    stopActiveFlow,
  ]);

  const replayAB = useCallback(async () => {
    if (!phrase || !l2Trans || !recording) return;
    stopActiveFlow();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      setStep('comparing');
      setActiveCompareSource('l2');
      await playTargetAudio(controller.signal);
      await sleepAbortable(450, controller.signal);
      setActiveCompareSource('user');
      await playAudioBlob(recording.blob, {
        rate: 1,
        signal: controller.signal,
      });
      setActiveCompareSource('none');
      setStep('ready_review');
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setStep('ready_review');
      }
    } finally {
      setActiveCompareSource('none');
    }
  }, [l2Trans, phrase, playTargetAudio, recording, stopActiveFlow]);

  const replaySingle = useCallback(
    async (which: 'l1' | 'l2' | 'user') => {
      if (!phrase) return;
      stopActiveFlow();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        if (which === 'l1') {
          await playMotherTongueAudio(controller.signal);
        } else if (which === 'l2') {
          setActiveCompareSource('l2');
          await playTargetAudio(controller.signal);
        } else if (which === 'user' && recording) {
          setActiveCompareSource('user');
          await playAudioBlob(recording.blob, {
            rate: 1,
            signal: controller.signal,
          });
        }
      } catch {
        // ignore abort
      } finally {
        setActiveCompareSource('none');
      }
    },
    [phrase, playMotherTongueAudio, playTargetAudio, recording, stopActiveFlow]
  );

  // Stop recording early during Step 3
  const handleStopRecordingEarly = () => {
    micSessionRef.current?.stop();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (step === 'shadowing') {
          handleStopRecordingEarly();
        } else if (step === 'listening_l1' || step === 'listening_l2' || step === 'comparing') {
          stopActiveFlow();
          setStep(recording ? 'ready_review' : 'idle');
        } else {
          runFullShadowLoop();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (e.shiftKey) {
          runFullShadowLoop();
        } else if (recording) {
          replayAB();
        }
      } else if (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') {
        onNextPhrase();
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'ArrowLeft') {
        onPrevPhrase();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNextPhrase, onPrevPhrase, recording, replayAB, runFullShadowLoop, step, stopActiveFlow]);

  // Custom native audio recorder / uploader per phrase
  const toggleRecordCustomRef = async () => {
    if (!phrase) return;
    if (isRecordingCustomRef) {
      customRefMicRef.current?.stop();
      setIsRecordingCustomRef(false);
      return;
    }
    try {
      setErrorMsg('');
      setIsRecordingCustomRef(true);
      const session = await startMicRecording({
        maxDurationMs: 12000,
        langBcp47: l2Lang.bcp47,
        enableStt: false,
      });
      customRefMicRef.current = session;
      const res = await session.promise;
      await saveCustomReferenceAudio({
        phraseId: phrase.id,
        langId: settings.targetLanguage,
        blob: res.blob,
        durationMs: res.durationMs,
        updatedAt: Date.now(),
      });
      const saved = await getCustomReferenceAudio(phrase.id, settings.targetLanguage);
      setCustomL2Audio(saved);
      onCustomAudioChanged(phrase.id, settings.targetLanguage, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record native reference audio.');
    } finally {
      setIsRecordingCustomRef(false);
      customRefMicRef.current = null;
    }
  };

  const handleUploadCustomAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !phrase) return;
    try {
      const { durationMs } = await extractWaveformPeaksFromFile(file);
      await saveCustomReferenceAudio({
        phraseId: phrase.id,
        langId: settings.targetLanguage,
        blob: file,
        durationMs,
        updatedAt: Date.now(),
      });
      const saved = await getCustomReferenceAudio(phrase.id, settings.targetLanguage);
      setCustomL2Audio(saved);
      onCustomAudioChanged(phrase.id, settings.targetLanguage, true);
    } catch {
      setErrorMsg('Could not read uploaded audio file.');
    }
  };

  const handleRemoveCustomAudio = async () => {
    if (!phrase) return;
    await deleteCustomReferenceAudio(phrase.id, settings.targetLanguage);
    setCustomL2Audio(null);
    onCustomAudioChanged(phrase.id, settings.targetLanguage, false);
  };

  if (!phrase) {
    return (
      <div className="flex-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 flex items-center justify-center text-sm text-slate-500">
        Select or create a phrase to start shadowing.
      </div>
    );
  }

  const isTargetRevealed =
    settings.alwaysShowTargetText ||
    peekTarget ||
    step === 'comparing' ||
    step === 'ready_review';

  const isL2Hebrew =
    settings.targetLanguage === 'he-mod' || settings.targetLanguage === 'he-bib';
  const showL2Niqqud =
    settings.targetLanguage === 'he-bib' ||
    (settings.targetLanguage === 'he-mod' && settings.showModernNiqqud);

  const l2DisplayText =
    l2Trans && isL2Hebrew && showL2Niqqud && l2Trans.textWithNiqqud
      ? l2Trans.textWithNiqqud
      : l2Trans?.text || '';

  const activeChapterSlice = phrase ? chapterAudio?.slices?.[phrase.id] : undefined;
  const hasValidChapterSlice = Boolean(
    activeChapterSlice && activeChapterSlice.endSec > activeChapterSlice.startSec
  );

  const l2VoiceMissing =
    !diagnostics[settings.targetLanguage]?.selectedVoice &&
    !customL2Audio &&
    !hasValidChapterSlice &&
    !l2Trans?.audioUrl;
  const isBusy =
    step === 'listening_l1' ||
    step === 'listening_l2' ||
    step === 'shadowing' ||
    step === 'comparing';

  return (
    <section className="flex-1 flex flex-col gap-4">
      {/* Main Studio Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
        {/* Card Header: Progress & Stepper */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrevPhrase}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="Previous phrase (P / Left)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              Phrase {phraseIndex + 1} / {totalPhrases}
            </span>
            <button
              type="button"
              onClick={onNextPhrase}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="Next phrase (N / Right)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* 4-Step Visual Stepper */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {STEP_META.map((s, idx) => {
              const active = step === s.id;
              const passed =
                step === 'ready_review' ||
                (step === 'listening_l2' && idx < 1) ||
                (step === 'shadowing' && idx < 2) ||
                (step === 'comparing' && idx < 3);
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm scale-[1.02]'
                      : passed
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700/70'
                  }`}
                >
                  <span>{s.label}</span>
                </div>
              );
            })}
          </div>

          {/* Bookmark & Mastered */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleNeedsPractice(phrase.id)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                isNeedsPractice
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Flag for extra practice"
            >
              <Star className={`w-3.5 h-3.5 ${isNeedsPractice ? 'fill-amber-400 text-amber-400' : ''}`} />
              <span className="hidden sm:inline">Needs Practice</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleMastered(phrase.id)}
              className={`p-1.5 rounded-lg border transition-colors ${
                isMastered
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-emerald-500'
              }`}
              title="Mark as mastered"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Missing voice warning */}
          {l2VoiceMissing && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                No browser <strong>{l2Lang.bcp47}</strong> voice detected on this device. Attach
                custom reference audio below or install an OS speech pack.
              </span>
            </div>
          )}

          {/* L1 Card (Mother Tongue - Always Visible) */}
          <div
            className={`rounded-2xl p-5 border transition-all ${
              step === 'listening_l1'
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  Mother Tongue · {l1Lang.label}
                </span>
                {settings.motherTongue === 'yue' && (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ showJyutping: !settings.showJyutping })}
                    className="text-[11px] text-slate-500 hover:text-indigo-500 underline underline-offset-2"
                  >
                    {settings.showJyutping ? 'Hide Jyutping' : 'Show Jyutping'}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => replaySingle('l1')}
                className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-500 px-2 py-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Listen L1</span>
              </button>
            </div>

            {l1Trans ? (
              <div dir={l1Lang.dir} className="space-y-1">
                <p
                  className={`text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white ${
                    settings.motherTongue.startsWith('he') ? 'hebrew-text text-2xl sm:text-3xl' : ''
                  }`}
                >
                  {l1Trans.text}
                </p>
                {l1Trans.phonetic &&
                  (settings.motherTongue !== 'yue' || settings.showJyutping) && (
                    <p className="text-sm text-slate-500 dark:text-slate-400 font-mono">
                      {l1Trans.phonetic}
                    </p>
                  )}
              </div>
            ) : (
              <p className="text-sm text-amber-500">
                No {l1Lang.label} translation on this phrase.
              </p>
            )}
          </div>

          {/* L2 Card (Target Language - Audio-First Blur with Reveal) */}
          <div
            className={`rounded-2xl p-5 border transition-all ${
              step === 'listening_l2' || activeCompareSource === 'l2'
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/35 ring-2 ring-indigo-500/25'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                  Target · {l2Lang.label}
                </span>

                {settings.targetLanguage === 'he-mod' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ showModernNiqqud: !settings.showModernNiqqud })
                    }
                    className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors ${
                      settings.showModernNiqqud
                        ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-600 dark:text-indigo-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {settings.showModernNiqqud ? 'Niqqud: ON' : 'Niqqud: OFF'}
                  </button>
                )}

                {l2Trans?.phonetic && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ showTransliteration: !settings.showTransliteration })
                    }
                    className="text-[11px] text-slate-500 hover:text-indigo-500 underline underline-offset-2"
                  >
                    {settings.showTransliteration
                      ? `Hide ${l2Lang.phoneticLabel}`
                      : `Show ${l2Lang.phoneticLabel}`}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!settings.alwaysShowTargetText && !isTargetRevealed && (
                  <button
                    type="button"
                    onClick={() => setPeekTarget(true)}
                    className="flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Peek</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ alwaysShowTargetText: !settings.alwaysShowTargetText })
                  }
                  className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                  title="Audio-first hides target text until comparison"
                >
                  {settings.alwaysShowTargetText ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>{settings.alwaysShowTargetText ? 'Always Visible' : 'Audio-First'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => replaySingle('l2')}
                  disabled={!l2Trans}
                  className="flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 px-2.5 py-1 rounded-lg disabled:opacity-40"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Listen L2</span>
                </button>
              </div>
            </div>

            {l2Trans ? (
              <div
                onClick={() => !isTargetRevealed && setPeekTarget(true)}
                className={`relative rounded-xl transition-all ${
                  !isTargetRevealed ? 'cursor-pointer select-none' : ''
                }`}
              >
                <div
                  dir={l2Lang.dir}
                  className={`space-y-1.5 transition-all duration-300 ${
                    isTargetRevealed ? 'blur-0 opacity-100' : 'blur-md opacity-30'
                  }`}
                >
                  <p
                    className={`font-semibold text-slate-900 dark:text-white ${
                      isL2Hebrew
                        ? 'hebrew-text text-3xl sm:text-4xl tracking-wide'
                        : 'text-2xl sm:text-3xl'
                    }`}
                  >
                    {l2DisplayText}
                  </p>
                  {l2Trans.phonetic && settings.showTransliteration && (
                    <p
                      dir="ltr"
                      className="text-sm text-indigo-600 dark:text-indigo-300 font-medium"
                    >
                      {l2Trans.phonetic}
                    </p>
                  )}
                  {l2Trans.note && (
                    <p dir="ltr" className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      {l2Trans.note}
                    </p>
                  )}
                </div>

                {!isTargetRevealed && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="px-3 py-1.5 rounded-full bg-slate-900/80 dark:bg-slate-800/90 text-white text-xs font-medium shadow-sm flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Audio-first mode · Tap to peek</span>
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-amber-500">
                This phrase does not include {l2Lang.label}. Switch target language or pick another
                deck.
              </p>
            )}
          </div>

          {/* Step 3 Live Shadowing Recorder OR Step 4 A/B Comparison Deck */}
          {step === 'shadowing' && (
            <div className="rounded-2xl border-2 border-rose-500/70 bg-rose-500/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
                  <span className="text-sm font-semibold text-rose-600 dark:text-rose-300">
                    Speak &amp; Shadow Now…
                  </span>
                </div>
                <span className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-300 tabular-nums">
                  {remainingMs === null
                    ? `${(elapsedMs / 1000).toFixed(1)}s (Manual)`
                    : `${(remainingMs / 1000).toFixed(1)}s left`}
                </span>
              </div>

              <WaveformBar peaks={liveLevels} active accent="rose" heightClass="h-14" />

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {remainingMs !== null && (
                  <button
                    type="button"
                    onClick={() => micSessionRef.current?.extendMs(3000)}
                    className="px-4 py-2.5 rounded-xl border border-rose-400/60 bg-white/80 dark:bg-slate-900/70 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs font-semibold"
                  >
                    +3s More Time
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStopRecordingEarly}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Done Speaking (Space)</span>
                </button>
              </div>
            </div>
          )}

          {recording && step !== 'shadowing' && (
            <div
              className={`rounded-2xl border p-5 space-y-4 transition-all ${
                activeCompareSource === 'user'
                  ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Waves className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Your Shadow Recording ({(recording.durationMs / 1000).toFixed(1)}s)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => replaySingle('l2')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      activeCompareSource === 'l2'
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Target</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => replaySingle('user')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      activeCompareSource === 'user'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Yours</span>
                  </button>
                  <button
                    type="button"
                    onClick={replayAB}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
                    title="Play Target then Your Recording (R)"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>A/B Compare</span>
                  </button>
                </div>
              </div>

              <WaveformBar
                peaks={recording.peaks}
                active={activeCompareSource === 'user'}
                accent="emerald"
                heightClass="h-12"
              />

              {sttAvailable && settings.enableSttCheck && recording.sttTranscript && (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs">
                  <span className="text-slate-400 mr-2">Browser Speech-to-Text heard:</span>
                  <span
                    dir={l2Lang.dir}
                    className="font-medium text-slate-800 dark:text-slate-100"
                  >
                    {recording.sttTranscript}
                  </span>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Primary Studio Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              {!isBusy ? (
                <button
                  type="button"
                  disabled={!l2Trans}
                  onClick={runFullShadowLoop}
                  className="flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-40 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 transition-all"
                >
                  {recording ? (
                    <RotateCcw className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  <span>
                    {recording ? 'Retry Full Shadow Loop' : 'Start Shadow Loop'}
                  </span>
                </button>
              ) : step !== 'shadowing' ? (
                <button
                  type="button"
                  onClick={() => {
                    stopActiveFlow();
                    setStep(recording ? 'ready_review' : 'idle');
                  }}
                  className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold"
                >
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Stop</span>
                </button>
              ) : null}

              {recording && !isBusy && (
                <button
                  type="button"
                  onClick={onNextPhrase}
                  className="flex items-center gap-1.5 px-4 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  <span>Next Phrase</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Speed, Speak Time & Hands-Free Toggles */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  L2 Speed
                </span>
                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 p-0.5">
                  {([0.5, 0.65, 0.75, 0.9, 1, 1.2] as PlaybackSpeed[]).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setActiveTargetSpeed(spd)}
                      className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
                        activeTargetSpeed === spd
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Speak Time
                </span>
                <select
                  aria-label="Speaking recording window"
                  value={settings.speakingTimeMode}
                  onChange={(e) =>
                    onUpdateSettings({
                      speakingTimeMode: e.target.value as SpeakingTimeMode,
                    })
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="normal">Normal (2x)</option>
                  <option value="generous">Generous (2.5x)</option>
                  <option value="extra">Extra Long (3.5x)</option>
                  <option value="manual">Manual (No Timer)</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settings.handsFreeAutoAdvance}
                  onChange={(e) =>
                    onUpdateSettings({ handsFreeAutoAdvance: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Hands-Free Auto-Advance</span>
              </label>

              {sttAvailable && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={settings.enableSttCheck}
                    onChange={(e) => onUpdateSettings({ enableSttCheck: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>STT Check</span>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Footer: Custom Native Audio Fallback + Shortcuts */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Reference Audio ({l2Lang.label}):
            </span>
            {customL2Audio ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-medium">
                Custom native clip active ({(customL2Audio.durationMs / 1000).toFixed(1)}s)
                <button
                  type="button"
                  onClick={handleRemoveCustomAudio}
                  title="Revert to default audio"
                  className="hover:text-rose-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ) : hasValidChapterSlice && activeChapterSlice ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-medium">
                Chapter MP3 ({activeChapterSlice.startSec.toFixed(1)}s–
                {activeChapterSlice.endSec.toFixed(1)}s)
              </span>
            ) : l2Trans?.audioUrl ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-medium">
                Neural Voice MP3
              </span>
            ) : (
              <span>Browser TTS</span>
            )}
            <button
              type="button"
              onClick={toggleRecordCustomRef}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border transition-colors ${
                isRecordingCustomRef
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Mic className="w-3 h-3" />
              <span>{isRecordingCustomRef ? 'Stop Native Rec' : 'Record Native'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Upload className="w-3 h-3" />
              <span>Upload Audio</span>
            </button>
            <button
              type="button"
              onClick={onOpenChapterSlicer}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-indigo-400/50 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-medium"
              title="Slice a downloaded Open.Bible chapter MP3 by verse timestamps"
            >
              <Scissors className="w-3 h-3" />
              <span>Chapter MP3 Slicer</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleUploadCustomAudio}
            />
          </div>

          <div className="hidden md:flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">
                Space
              </kbd>{' '}
              Start / Stop
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">
                R
              </kbd>{' '}
              A/B Replay
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">
                P / N
              </kbd>{' '}
              Prev / Next
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
