import type { BeatAccent, SoundType, Subdivision } from "../../hooks/useMetronomeAudio";
import type { TranslationKey } from "../../i18n";

export type TimeSignatureOption =
  | "4/4"
  | "3/4"
  | "6/8"
  | "5/4"
  | "7/8"
  | "8/4"
  | "9/8"
  | "5/4 2+3"
  | "5/4 3+2"
  | "7/8 3+4"
  | "7/8 4+3"
  | "7/8 3+2+2";

export interface SignatureOption {
  label: TimeSignatureOption;
  beats: number;
  accents?: BeatAccent[];
}

export const SIGNATURES: SignatureOption[] = [
  { label: "4/4", beats: 4 },
  { label: "3/4", beats: 3 },
  { label: "6/8", beats: 6 },
  { label: "5/4", beats: 5 },
  { label: "7/8", beats: 7 },
  { label: "8/4", beats: 8 },
  { label: "9/8", beats: 9 },
  {
    label: "5/4 2+3",
    beats: 5,
    accents: ["strong", "normal", "strong", "normal", "normal"],
  },
  {
    label: "5/4 3+2",
    beats: 5,
    accents: ["strong", "normal", "normal", "strong", "normal"],
  },
  {
    label: "7/8 3+4",
    beats: 7,
    accents: ["strong", "normal", "normal", "strong", "normal", "normal", "normal"],
  },
  {
    label: "7/8 4+3",
    beats: 7,
    accents: ["strong", "normal", "normal", "normal", "strong", "normal", "normal"],
  },
  {
    label: "7/8 3+2+2",
    beats: 7,
    accents: ["strong", "normal", "normal", "strong", "normal", "strong", "normal"],
  },
];

export const SUBDIVISIONS: { value: Subdivision; symbol: string; labelKey: TranslationKey }[] = [
  { value: 1, symbol: "♩", labelKey: "subdivisionQuarter" },
  { value: 2, symbol: "♫", labelKey: "subdivisionEighth" },
  { value: 3, symbol: "♪♪♪", labelKey: "subdivisionTriplet" },
  { value: 4, symbol: "♬", labelKey: "subdivisionSixteenth" },
];

export const SOUND_TYPES: { value: SoundType; labelKey: TranslationKey }[] = [
  { value: "wood", labelKey: "soundWood" },
  { value: "pulse", labelKey: "soundPulse" },
  { value: "click", labelKey: "soundClick" },
  { value: "sample", labelKey: "soundSample" },
];

export function beatsOf(label: TimeSignatureOption): number {
  return SIGNATURES.find((signature) => signature.label === label)?.beats ?? 4;
}

export function accentsOf(label: TimeSignatureOption): BeatAccent[] | null {
  const preset = SIGNATURES.find((signature) => signature.label === label)?.accents;
  return preset ? [...preset] : null;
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
  return ((current % 4) + 1) as Subdivision;
}
