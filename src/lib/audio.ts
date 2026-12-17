import { LANGUAGES } from '../data/starterDecks';
import { LanguageId } from '../types/shadow';

export interface VoiceDiagnostic {
  langId: LanguageId;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoice: SpeechSynthesisVoice | null;
  isExactMatch: boolean;
}

export function getAllVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}

export function pickBestVoice(
  langId: LanguageId,
  preferredVoiceUri?: string,
  voices: SpeechSynthesisVoice[] = getAllVoices()
): { voice: SpeechSynthesisVoice | null; isExactMatch: boolean } {
  if (voices.length === 0) return { voice: null, isExactMatch: false };

  if (preferredVoiceUri) {
    const manual = voices.find((v) => v.voiceURI === preferredVoiceUri);
    if (manual) return { voice: manual, isExactMatch: true };
  }

  const meta = LANGUAGES[langId];
  for (const tag of meta.fallbackBcp47) {
    const lower = tag.toLowerCase();
    // Prefer exact tag match first
    const exact = voices.find((v) => v.lang.toLowerCase() === lower);
    if (exact) {
      return {
        voice: exact,
        isExactMatch: lower === meta.bcp47.toLowerCase() || lower.startsWith(meta.bcp47.slice(0, 2)),
      };
    }
    // Then prefix match (e.g. he matches he-IL)
    const prefix = lower.split('-')[0];
    const partial = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (partial) {
      return {
        voice: partial,
        isExactMatch: prefix === meta.bcp47.slice(0, 2),
      };
    }
  }

  return { voice: null, isExactMatch: false };
}

export function getVoicesForLanguage(
  langId: LanguageId,
  voices: SpeechSynthesisVoice[] = getAllVoices()
): SpeechSynthesisVoice[] {
  const meta = LANGUAGES[langId];
  const prefixes = new Set(meta.fallbackBcp47.map((t) => t.toLowerCase().split('-')[0]));
  return voices.filter((v) => prefixes.has(v.lang.toLowerCase().split('-')[0]));
}

export function buildVoiceDiagnostics(
  preferredVoices: Partial<Record<LanguageId, string>>
): Record<LanguageId, VoiceDiagnostic> {
  const voices = getAllVoices();
  const ids: LanguageId[] = ['yue', 'en', 'he-mod', 'he-bib'];
  const result = {} as Record<LanguageId, VoiceDiagnostic>;

  for (const id of ids) {
    const { voice, isExactMatch } = pickBestVoice(id, preferredVoices[id], voices);
    result[id] = {
      langId: id,
      availableVoices: getVoicesForLanguage(id, voices),
      selectedVoice: voice,
      isExactMatch,
    };
  }
  return result;
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeakResult {
  durationMs: number;
  usedFallbackEstimate: boolean;
}

export function estimateSpeechDurationMs(text: string, rate = 1): number {
  const words = text.trim().split(/\s+/).length;
  // CJK characters have no spaces; estimate by character count too
  const cjkChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const baseMs = Math.max(1500, cjkChars * 260 + words * 360 + 400);
  return Math.round(baseMs / rate);
}

/**
 * Speak text via Web Speech API and resolve when finished (with actual duration).
 */
export function speakText(
  text: string,
  langId: LanguageId,
  options: {
    rate?: number;
    preferredVoiceUri?: string;
    signal?: AbortSignal;
  } = {}
): Promise<SpeakResult> {
  const rate = options.rate ?? 1;
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      const est = estimateSpeechDurationMs(text, rate);
      const t = globalThis.setTimeout(() => resolve({ durationMs: est, usedFallbackEstimate: true }), est);
      options.signal?.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
      });
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const { voice } = pickBestVoice(langId, options.preferredVoiceUri);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = LANGUAGES[langId].bcp47;
    }
    utterance.rate = rate;

    const startedAt = performance.now();
    let settled = false;

    const cleanup = () => {
      options.signal?.removeEventListener('abort', onAbort);
      clearTimeout(safetyTimeout);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      window.speechSynthesis.cancel();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    options.signal?.addEventListener('abort', onAbort);

    // Chrome/Windows sometimes drops onend for long/empty utterances; add generous safety timeout
    const estimated = estimateSpeechDurationMs(text, rate);
    const safetyTimeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ durationMs: Math.max(1200, performance.now() - startedAt), usedFallbackEstimate: true });
    }, Math.max(8000, estimated * 2.5));

    utterance.onend = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        durationMs: Math.max(900, Math.round(performance.now() - startedAt)),
        usedFallbackEstimate: false,
      });
    };

    utterance.onerror = (ev) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (ev.error === 'interrupted' || ev.error === 'canceled') {
        reject(new DOMException('Aborted', 'AbortError'));
      } else {
        // Fallback timing if TTS voice is unavailable on host OS
        resolve({ durationMs: estimated, usedFallbackEstimate: true });
      }
    };

    window.speechSynthesis.speak(utterance);
  });
}

function playSourceUrl(
  url: string,
  options: {
    rate?: number;
    signal?: AbortSignal;
    revokeAfter?: boolean;
    startSec?: number;
    endSec?: number;
  } = {}
): Promise<number> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      if (options.revokeAfter) URL.revokeObjectURL(url);
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const audio = new Audio(url);
    audio.playbackRate = options.rate ?? 1;
    audio.preservesPitch = true;
    const startSec = typeof options.startSec === 'number' && options.startSec > 0 ? options.startSec : 0;
    const endSec =
      typeof options.endSec === 'number' && options.endSec > startSec ? options.endSec : null;

    let startedAt = performance.now();
    let settled = false;
    let pollTimer = 0;

    const cleanup = () => {
      clearInterval(pollTimer);
      options.signal?.removeEventListener('abort', onAbort);
      audio.pause();
      if (options.revokeAfter) {
        URL.revokeObjectURL(url);
      }
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      const elapsed = Math.max(400, Math.round(performance.now() - startedAt));
      cleanup();
      resolve(elapsed);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    options.signal?.addEventListener('abort', onAbort);

    audio.onended = finish;

    audio.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Failed to play audio clip.'));
    };

    const startPlayback = () => {
      if (settled) return;
      if (startSec > 0) {
        try {
          audio.currentTime = startSec;
        } catch {
          // ignore if seeking isn't ready yet
        }
      }
      startedAt = performance.now();
      if (endSec !== null) {
        pollTimer = window.setInterval(() => {
          if (audio.currentTime >= endSec) {
            finish();
          }
        }, 40);
      }
      audio.play().catch((err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      });
    };

    if (startSec > 0) {
      audio.addEventListener('loadedmetadata', startPlayback, { once: true });
      audio.load();
    } else {
      startPlayback();
    }
  });
}

/**
 * Play a Blob audio (user recording or custom reference audio) at a given playbackRate.
 */
export function playAudioBlob(
  blob: Blob,
  options: { rate?: number; signal?: AbortSignal; startSec?: number; endSec?: number } = {}
): Promise<number> {
  const url = URL.createObjectURL(blob);
  return playSourceUrl(url, { ...options, revokeAfter: true });
}

/**
 * Play a static audio file URL (e.g. bundled neural MP3) at a given playbackRate.
 */
export function playAudioUrl(
  url: string,
  options: { rate?: number; signal?: AbortSignal; startSec?: number; endSec?: number } = {}
): Promise<number> {
  return playSourceUrl(resolveAudioUrl(url), { ...options, revokeAfter: false });
}

export function resolveAudioUrl(url: string): string {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return url;
  const appBase = new URL(import.meta.env.BASE_URL, window.location.href);
  return new URL(url.replace(/^\/+/, ''), appBase).href;
}

/**
 * Soft studio cue beep using Web Audio API before mic recording starts.
 */
export async function playCueBeep(freq = 660, durationSec = 0.12): Promise<void> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec);
    await new Promise((r) => setTimeout(r, durationSec * 1000 + 30));
    await ctx.close();
  } catch {
    // ignore if audio context blocked
  }
}

export async function extractWaveformPeaks(blob: Blob, barCount = 48): Promise<{ peaks: number[]; durationMs: number }> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { peaks: Array(barCount).fill(0.2), durationMs: 2000 };
    const ctx = new AudioCtx();
    const arr = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    const channel = decoded.getChannelData(0);
    const step = Math.max(1, Math.floor(channel.length / barCount));
    const peaks: number[] = [];
    for (let i = 0; i < barCount; i++) {
      let max = 0;
      const start = i * step;
      const end = Math.min(channel.length, start + step);
      for (let j = start; j < end; j++) {
        const v = Math.abs(channel[j]);
        if (v > max) max = v;
      }
      peaks.push(Math.min(1, Math.max(0.06, max)));
    }
    const durationMs = Math.round(decoded.duration * 1000);
    await ctx.close();
    return { peaks, durationMs };
  } catch {
    return { peaks: Array(barCount).fill(0.25), durationMs: 2000 };
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

export interface MicSession {
  stop: () => void;
  extendMs: (extraMs: number) => void;
  promise: Promise<{
    blob: Blob;
    durationMs: number;
    peaks: number[];
    sttTranscript?: string;
  }>;
}

/**
 * Record from microphone with live level callback + optional parallel SpeechRecognition transcript.
 */
export async function startMicRecording(options: {
  maxDurationMs: number | null;
  langBcp47: string;
  enableStt: boolean;
  onLiveLevel?: (levels: number[]) => void;
  onTick?: (info: { elapsedMs: number; remainingMs: number | null }) => void;
}): Promise<MicSession> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : '';

  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  // Live analyser for waveform
  let audioCtx: AudioContext | null = null;
  let rafId = 0;
  const liveBars = new Array(32).fill(0.08);
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const sampleLoop = () => {
        analyser.getByteTimeDomainData(data);
        let maxAmp = 0;
        for (let i = 0; i < data.length; i++) {
          const norm = Math.abs(data[i] - 128) / 128;
          if (norm > maxAmp) maxAmp = norm;
        }
        liveBars.shift();
        liveBars.push(Math.min(1, Math.max(0.06, maxAmp * 2.2)));
        options.onLiveLevel?.([...liveBars]);
        rafId = requestAnimationFrame(sampleLoop);
      };
      rafId = requestAnimationFrame(sampleLoop);
    }
  } catch {
    // ignore live visualizer errors
  }

  // Optional parallel SpeechRecognition
  let sttTranscript = '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let recognition: any = null;
  if (options.enableStt && isSpeechRecognitionSupported()) {
    try {
      const SR =
        (window as unknown as { SpeechRecognition?: new () => unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
      if (SR) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition = new SR() as any;
        recognition.lang = options.langBcp47;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onresult = (event: any) => {
          const text = event?.results?.[0]?.[0]?.transcript;
          if (typeof text === 'string') sttTranscript = text;
        };
        recognition.onerror = () => {
          // ignore unsupported language / no-speech errors
        };
        recognition.start();
      }
    } catch {
      recognition = null;
    }
  }

  const startedAt = performance.now();
  let currentMaxMs = options.maxDurationMs;
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    try {
      recognition?.stop();
    } catch {
      // ignore
    }
  };

  const extendMs = (extraMs: number) => {
    if (currentMaxMs !== null) {
      currentMaxMs += extraMs;
    }
  };

  const promise = new Promise<{
    blob: Blob;
    durationMs: number;
    peaks: number[];
    sttTranscript?: string;
  }>((resolve, reject) => {
    const tickInterval = window.setInterval(() => {
      const elapsedMs = performance.now() - startedAt;
      if (currentMaxMs === null) {
        options.onTick?.({ elapsedMs, remainingMs: null });
        if (elapsedMs >= 90000) {
          stop();
        }
      } else {
        const rem = Math.max(0, currentMaxMs - elapsedMs);
        options.onTick?.({ elapsedMs, remainingMs: rem });
        if (rem <= 0) {
          stop();
        }
      }
    }, 80);

    recorder.onstop = async () => {
      clearInterval(tickInterval);
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      if (audioCtx) {
        audioCtx.close().catch(() => undefined);
      }
      // Give STT a tiny moment to flush final result if any
      await new Promise((r) => setTimeout(r, 180));
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const { peaks, durationMs } = await extractWaveformPeaks(blob, 48);
      resolve({
        blob,
        durationMs: durationMs || Math.round(performance.now() - startedAt),
        peaks,
        sttTranscript: sttTranscript.trim() || undefined,
      });
    };

    recorder.onerror = () => {
      clearInterval(tickInterval);
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      reject(new Error('Microphone recording failed.'));
    };

    recorder.start(100);
  });

  return { stop, extendMs, promise };
}

export function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const t = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort);
  });
}
