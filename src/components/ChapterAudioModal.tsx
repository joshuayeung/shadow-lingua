import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Scissors, Square, Trash2, Upload, X } from 'lucide-react';
import { AudioSlice, ChapterAudioEntry, Deck, LanguageId } from '../types/shadow';
import { LANGUAGES } from '../data/starterDecks';
import { deleteChapterAudio, getChapterAudio, saveChapterAudio } from '../lib/storage';
import { playAudioBlob } from '../lib/audio';
import { extractWaveformPeaksFromFile } from '../lib/helpers';

interface ChapterAudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  deck: Deck | null;
  targetLanguage: LanguageId;
  onChapterAudioUpdated: (entry: ChapterAudioEntry | null) => void;
}

export const ChapterAudioModal: React.FC<ChapterAudioModalProps> = ({
  isOpen,
  onClose,
  deck,
  targetLanguage,
  onChapterAudioUpdated,
}) => {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState('');
  const [durationMs, setDurationMs] = useState(0);
  const [slices, setSlices] = useState<Record<string, AudioSlice>>({});
  const [currentTime, setCurrentTime] = useState(0);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const testAbortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const objectUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : ''), [blob]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  useEffect(() => {
    if (!isOpen || !deck) return;
    getChapterAudio(deck.id, targetLanguage).then((entry) => {
      if (entry) {
        setBlob(entry.blob);
        setFileName(entry.fileName);
        setDurationMs(entry.durationMs);
        setSlices(entry.slices || {});
      } else {
        setBlob(null);
        setFileName('');
        setDurationMs(0);
        setSlices({});
      }
      setCurrentTime(0);
    });
    return () => {
      testAbortRef.current?.abort();
    };
  }, [isOpen, deck, targetLanguage]);

  if (!isOpen || !deck) return null;

  const langMeta = LANGUAGES[targetLanguage];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { durationMs: dur } = await extractWaveformPeaksFromFile(file);
    setBlob(file);
    setFileName(file.name);
    setDurationMs(dur);
  };

  const updateSlice = (phraseId: string, field: 'startSec' | 'endSec', value: number) => {
    const clean = Math.max(0, Number.isFinite(value) ? Number(value.toFixed(2)) : 0);
    setSlices((prev) => {
      const existing = prev[phraseId] || { startSec: 0, endSec: 0 };
      return {
        ...prev,
        [phraseId]: {
          ...existing,
          [field]: clean,
        },
      };
    });
  };

  const setNowAsStart = (phraseId: string, index: number) => {
    const now = Number((audioRef.current?.currentTime ?? currentTime).toFixed(2));
    setSlices((prev) => {
      const next = { ...prev };
      next[phraseId] = {
        startSec: now,
        endSec: prev[phraseId]?.endSec || 0,
      };
      // Convenience: if previous phrase has a startSec and no endSec yet, close it at `now`
      if (index > 0) {
        const prevPhrase = deck.phrases[index - 1];
        const prevSlice = next[prevPhrase.id];
        if (prevSlice && !prevSlice.endSec && now > prevSlice.startSec) {
          next[prevPhrase.id] = { ...prevSlice, endSec: now };
        }
      }
      return next;
    });
  };

  const setNowAsEnd = (phraseId: string) => {
    const now = Number((audioRef.current?.currentTime ?? currentTime).toFixed(2));
    updateSlice(phraseId, 'endSec', now);
  };

  const handleTestSlice = async (phraseId: string) => {
    if (!blob) return;
    if (testingId === phraseId) {
      testAbortRef.current?.abort();
      setTestingId(null);
      return;
    }
    const slice = slices[phraseId];
    if (!slice || slice.endSec <= slice.startSec) return;

    testAbortRef.current?.abort();
    const ctrl = new AbortController();
    testAbortRef.current = ctrl;
    audioRef.current?.pause();
    setTestingId(phraseId);
    try {
      await playAudioBlob(blob, {
        rate: 1,
        startSec: slice.startSec,
        endSec: slice.endSec,
        signal: ctrl.signal,
      });
    } catch {
      // ignore abort
    } finally {
      setTestingId(null);
    }
  };

  const handleSave = async () => {
    if (!blob) return;
    setSaving(true);
    try {
      const validSlices: Record<string, AudioSlice> = {};
      for (const [id, s] of Object.entries(slices)) {
        if (s.endSec > s.startSec) {
          validSlices[id] = s;
        }
      }
      const entryData = {
        deckId: deck.id,
        langId: targetLanguage,
        fileName,
        blob,
        durationMs,
        slices: validSlices,
        updatedAt: Date.now(),
      };
      await saveChapterAudio(entryData);
      const saved = await getChapterAudio(deck.id, targetLanguage);
      onChapterAudioUpdated(saved);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    await deleteChapterAudio(deck.id, targetLanguage);
    setBlob(null);
    setFileName('');
    setSlices({});
    onChapterAudioUpdated(null);
  };

  const seekBy = (delta: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime + delta);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Scissors className="w-5 h-5 text-indigo-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Chapter MP3 Verse Slicer · {langMeta.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Load a human chapter MP3 (e.g. from Open.Bible) and mark verse timestamps for{' '}
                <strong>{deck.title}</strong>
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

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Upload / Active Chapter MP3 */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {fileName ? `Loaded: ${fileName}` : 'No chapter MP3 loaded yet'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {durationMs > 0
                    ? `Duration: ${(durationMs / 1000).toFixed(1)}s · Stored locally in browser IndexedDB`
                    : 'Supports .mp3, .m4a, .wav, .ogg'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {blob && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{blob ? 'Replace MP3' : 'Upload Chapter MP3'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </div>
            </div>

            {objectUrl && (
              <div className="space-y-2 pt-1">
                <audio
                  ref={audioRef}
                  controls
                  src={objectUrl}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  className="w-full h-9"
                />
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => seekBy(-2)}
                      className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-medium"
                    >
                      -2s
                    </button>
                    <button
                      type="button"
                      onClick={() => seekBy(2)}
                      className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-medium"
                    >
                      +2s
                    </button>
                  </div>
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    Cursor: {currentTime.toFixed(2)}s
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Verse Timestamp Table */}
          {blob && (
            <div className="space-y-2">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
                Tip: Play the chapter MP3 and click <strong>Start = Now</strong> at the beginning of
                each verse — it automatically closes the previous verse&apos;s End timestamp!
              </div>
              {deck.phrases.map((phrase, idx) => {
                const l2 = phrase.translations[targetLanguage];
                const slice = slices[phrase.id] || { startSec: 0, endSec: 0 };
                const isValid = slice.endSec > slice.startSec;

                return (
                  <div
                    key={phrase.id}
                    className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isValid
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/30'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-400 mb-0.5">
                        #{idx + 1} {phrase.tags?.[0] ? `· ${phrase.tags[0]}` : ''}
                      </div>
                      <div
                        dir={langMeta.dir}
                        className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate"
                      >
                        {l2?.textWithNiqqud || l2?.text || 'No target text'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        aria-label={`Start seconds for phrase ${idx + 1}`}
                        value={slice.startSec || ''}
                        placeholder="Start"
                        onChange={(e) =>
                          updateSlice(phrase.id, 'startSec', parseFloat(e.target.value))
                        }
                        className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                      />
                      <span className="text-xs text-slate-400">–</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        aria-label={`End seconds for phrase ${idx + 1}`}
                        value={slice.endSec || ''}
                        placeholder="End"
                        onChange={(e) =>
                          updateSlice(phrase.id, 'endSec', parseFloat(e.target.value))
                        }
                        className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setNowAsStart(phrase.id, idx)}
                        className="px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500/20 text-slate-700 dark:text-slate-200"
                      >
                        Start=Now
                      </button>
                      <button
                        type="button"
                        onClick={() => setNowAsEnd(phrase.id)}
                        className="px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500/20 text-slate-700 dark:text-slate-200"
                      >
                        End=Now
                      </button>
                      <button
                        type="button"
                        disabled={!isValid}
                        onClick={() => handleTestSlice(phrase.id)}
                        className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-white"
                        title="Test verse slice"
                      >
                        {testingId === phrase.id ? (
                          <Square className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
          <button
            type="button"
            disabled={!blob || saving}
            onClick={handleSave}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white shadow-sm"
          >
            {saving ? 'Saving…' : 'Save Chapter Slices'}
          </button>
        </div>
      </div>
    </div>
  );
};
