import { clampBpm } from "../../hooks/useMetronomeAudio";
import type { BeatAccent, SoundType, Subdivision } from "../../hooks/useMetronomeAudio";

export type TimeSignatureOption = "4/4" | "3/4" | "6/8" | "5/4" | "7/8";

export const SIGNATURES: { label: TimeSignatureOption; beats: number }[] = [
  { label: "4/4", beats: 4 },
  { label: "3/4", beats: 3 },
  { label: "6/8", beats: 6 },
  { label: "5/4", beats: 5 },
  { label: "7/8", beats: 7 },
];

export const SUBDIVISIONS: { value: Subdivision; label: string; symbol: string }[] = [
  { value: 1, label: "1/4", symbol: "♩" },
  { value: 2, label: "1/8", symbol: "♫" },
  { value: 3, label: "Trip", symbol: "♪♪♪" },
  { value: 4, label: "1/16", symbol: "♬" },
];

export const SOUND_TYPES: { value: SoundType; label: string }[] = [
  { value: "wood", label: "Wood" },
  { value: "pulse", label: "Pulse" },
  { value: "click", label: "Click" },
];

const SOUND_ORDER: SoundType[] = ["wood", "pulse", "click"];
const TAP_WINDOW_MS = 2500;
const TAP_LIMIT = 4;

export function beatsOf(label: TimeSignatureOption): number {
  return SIGNATURES.find((signature) => signature.label === label)?.beats ?? 4;
}

export function createDefaultAccents(beats: number): BeatAccent[] {
  return Array.from({ length: beats }, (_, index): BeatAccent =>
    index === 0 ? "strong" : "normal",
  );
}

export function nextAccent(current: BeatAccent): BeatAccent {
  if (current === "strong") return "normal";
  if (current === "normal") return "mute";
  return "strong";
}

export function resizeAccents(accents: BeatAccent[], beats: number): BeatAccent[] {
  return Array.from(
    { length: beats },
    (_, index): BeatAccent => accents[index] ?? (index === 0 ? "strong" : "normal"),
  );
}

export function nextSubdivision(current: Subdivision): Subdivision {
  return (((current % 4) + 1) as Subdivision);
}

export function nextSoundType(current: SoundType): SoundType {
  const index = SOUND_ORDER.indexOf(current);
  return SOUND_ORDER[(index + 1) % SOUND_ORDER.length] ?? "wood";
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
