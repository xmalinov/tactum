import type { BeatAccent } from "../../hooks/useMetronomeAudio";
import { t, type Lang, type TranslationKey } from "../../i18n";

export interface BeatOrbsProps {
  lang: Lang;
  accents: BeatAccent[];
  currentBeat: number;
  isPlaying: boolean;
  onCycle: (index: number) => void;
}

const ACCENT_KEYS: Record<BeatAccent, TranslationKey> = {
  strong: "accentStrong",
  normal: "accentNormal",
  mute: "accentMute",
};

function orbClass(accent: BeatAccent, isActive: boolean): string {
  if (!isActive) return `beat-orb--preset-${accent}`;
  if (accent === "strong") return "beat-orb--active-strong";
  if (accent === "normal") return "beat-orb--active-normal";
  return "beat-orb--active-mute";
}

export function BeatOrbs({ lang, accents, currentBeat, isPlaying, onCycle }: BeatOrbsProps) {
  return (
    <div class="beat-orbs-row" role="group" aria-label={t(lang, "beatAccents")}>
      {accents.map((accent, index) => (
        <button
          key={index}
          type="button"
          class="beat-orb-btn"
          onClick={() => onCycle(index)}
          aria-label={t(lang, "beatLabel", {
            beat: index + 1,
            accent: t(lang, ACCENT_KEYS[accent]),
          })}
        >
          <span
            class={`beat-orb ${orbClass(accent, isPlaying && currentBeat === index)}`}
            data-beat={index + 1}
          />
        </button>
      ))}
    </div>
  );
}
