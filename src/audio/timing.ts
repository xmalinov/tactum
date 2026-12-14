export const MIN_BPM = 30;
export const MAX_BPM = 250;
export const TAP_WINDOW_MS = 2000;
export const TAP_LIMIT = 4;

export function clampBpm(value: number): number {
  return Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(value)));
}

export function beatIntervalSeconds(bpm: number): number {
  return 60 / clampBpm(bpm);
}

export function subdivisionStepSeconds(
  bpm: number,
  subdivision: 1 | 2 | 3 | 4,
): number {
  return beatIntervalSeconds(bpm) / subdivision;
}

export function recordTap(
  taps: readonly number[],
  now: number,
): { taps: number[]; bpm: number | null } {
  const recent = taps.filter((time) => now - time < TAP_WINDOW_MS);
  const updated = [...recent, now].slice(-TAP_LIMIT);
  if (updated.length < 2) return { taps: updated, bpm: null };

  let total = 0;
  for (let index = 1; index < updated.length; index++) {
    total += updated[index]! - updated[index - 1]!;
  }
  const average = total / (updated.length - 1);
  return { taps: updated, bpm: average > 0 ? clampBpm(60000 / average) : null };
}
