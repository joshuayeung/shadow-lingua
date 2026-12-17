export async function extractWaveformPeaksFromFile(file: File): Promise<{ durationMs: number }> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { durationMs: 2500 };
    const ctx = new AudioCtx();
    const buf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buf);
    await ctx.close();
    return { durationMs: Math.round(decoded.duration * 1000) };
  } catch {
    return { durationMs: 2500 };
  }
}
