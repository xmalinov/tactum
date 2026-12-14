import { clampBpm } from "../audio/timing";
import type { BeatAccent, SoundType, Subdivision } from "../hooks/useMetronomeAudio";
import { detectLang, type Lang } from "../i18n";
import { clampTimerMinutes } from "../ui/lib/timer";
import {
  type TimeSignatureOption,
  SIGNATURES,
  beatsOf,
  createDefaultAccents,
  resizeAccents,
} from "../ui/lib/pattern";

export const SETTINGS_STORAGE_KEY = "tactum.settings";
const SETTINGS_VERSION = 1;

export interface Settings {
  bpm: number;
  signature: TimeSignatureOption;
  subdivision: Subdivision;
  volume: number;
  muted: boolean;
  soundType: SoundType;
  lang: Lang;
  beatAccents: BeatAccent[];
  timerMinutes: number;
}

export function createDefaultSettings(lang?: Lang): Settings {
  const detected =
    lang ?? (typeof navigator !== "undefined" ? detectLang(navigator.language) : "en");
  return {
    bpm: 120,
    signature: "4/4",
    subdivision: 1,
    volume: 1,
    muted: false,
    soundType: "wood",
    lang: detected,
    beatAccents: createDefaultAccents(4),
    timerMinutes: 0,
  };
}

function isAccent(value: unknown): value is BeatAccent {
  return value === "strong" || value === "normal" || value === "mute";
}

function validateAccents(value: unknown, beats: number): BeatAccent[] {
  if (!Array.isArray(value)) return createDefaultAccents(beats);
  if (value.some((accent) => !isAccent(accent))) return createDefaultAccents(beats);
  return resizeAccents(value as BeatAccent[], beats);
}

function isSignature(value: unknown): value is TimeSignatureOption {
  return (
    typeof value === "string" && SIGNATURES.some((signature) => signature.label === value)
  );
}

export function validateSettings(value: unknown): Settings {
  const defaults = createDefaultSettings();
  if (typeof value !== "object" || value === null) return defaults;
  const raw = value as Record<string, unknown>;

  const signature = isSignature(raw.signature) ? raw.signature : defaults.signature;
  const subdivision =
    raw.subdivision === 1 || raw.subdivision === 2 || raw.subdivision === 3 || raw.subdivision === 4
      ? raw.subdivision
      : defaults.subdivision;
  const soundType: SoundType =
    raw.soundType === "wood" ||
    raw.soundType === "pulse" ||
    raw.soundType === "click" ||
    raw.soundType === "sample"
      ? raw.soundType
      : defaults.soundType;
  const bpm =
    typeof raw.bpm === "number" && Number.isFinite(raw.bpm)
      ? clampBpm(raw.bpm)
      : defaults.bpm;
  const volume =
    typeof raw.volume === "number" && Number.isFinite(raw.volume)
      ? Math.max(0, Math.min(1, raw.volume))
      : defaults.volume;
  const lang = raw.lang === "en" || raw.lang === "ru" ? raw.lang : defaults.lang;
  const timerMinutes =
    typeof raw.timerMinutes === "number" && Number.isFinite(raw.timerMinutes)
      ? clampTimerMinutes(raw.timerMinutes)
      : defaults.timerMinutes;

  return {
    bpm,
    signature,
    subdivision,
    volume,
    muted: typeof raw.muted === "boolean" ? raw.muted : defaults.muted,
    soundType,
    lang,
    beatAccents: validateAccents(raw.beatAccents, beatsOf(signature)),
    timerMinutes,
  };
}

export function loadSettings(): Settings {
  try {
    if (typeof localStorage === "undefined") return createDefaultSettings();
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!stored) return createDefaultSettings();
    return validateSettings(JSON.parse(stored) as unknown);
  } catch {
    return createDefaultSettings();
  }
}

export function saveSettings(settings: Settings): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ version: SETTINGS_VERSION, ...settings }),
    );
  } catch {
    // Private mode or full storage: keep working with in-memory settings.
  }
}
