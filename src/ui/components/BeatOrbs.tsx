import type { BeatAccent } from "../../hooks/useMetronomeAudio";

export interface BeatOrbsProps {
  accents: BeatAccent[];
  currentBeat: number;
  isPlaying: boolean;
  onCycle: (index: number) => void;
}

function orbClass(accent: BeatAccent, isActive: boolean): string {
  if (!isActive) return `beat-orb--preset-${accent}`;
  if (accent === "strong") return "beat-orb--active-strong";
  if (accent === "normal") return "beat-orb--active-normal";
  return "beat-orb--active-mute";
}

export function BeatOrbs({ accents, currentBeat, isPlaying, onCycle }: BeatOrbsProps) {
  return (
    <div class="beat-orbs-row" role="group" aria-label="Beat accents">
      {accents.map((accent, index) => (
        <button
          key={index}
          type="button"
          class="beat-orb-btn"
          onClick={() => onCycle(index)}
          aria-label={`Beat ${index + 1}: ${accent}`}
        >
          <span class={`beat-orb ${orbClass(accent, isPlaying && currentBeat === index)}`} />
        </button>
      ))}
    </div>
  );
}
