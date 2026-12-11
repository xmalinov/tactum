import type { SoundType, Subdivision } from "../../hooks/useMetronomeAudio";
import {
  type TimeSignatureOption,
  SOUND_TYPES,
  SUBDIVISIONS,
  SIGNATURES,
} from "../lib/pattern";

export interface SettingsCapsulesProps {
  signature: TimeSignatureOption;
  subdivision: Subdivision;
  soundType: SoundType;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onSelectSignature: (signature: TimeSignatureOption) => void;
  onCycleSubdivision: () => void;
  onCycleSound: () => void;
}

export function SettingsCapsules({
  signature,
  subdivision,
  soundType,
  menuOpen,
  onToggleMenu,
  onSelectSignature,
  onCycleSubdivision,
  onCycleSound,
}: SettingsCapsulesProps) {
  const subdivisionInfo = SUBDIVISIONS.find((item) => item.value === subdivision) ?? SUBDIVISIONS[0]!;
  const soundInfo = SOUND_TYPES.find((item) => item.value === soundType) ?? SOUND_TYPES[0]!;

  return (
    <div class="capsules-row">
      {menuOpen && (
        <div class="popover-menu" role="listbox" aria-label="Time signature">
          {SIGNATURES.map((option) => (
            <button
              key={option.label}
              type="button"
              class={`popover-option ${signature === option.label ? "popover-option--selected" : ""}`}
              onClick={() => onSelectSignature(option.label)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        class={`capsule-btn ${menuOpen ? "capsule-btn--open" : ""}`}
        onClick={onToggleMenu}
        aria-expanded={menuOpen}
        aria-label="Time signature"
      >
        <span class="capsule-label">Meter</span>
        <span class="tabular-nums font-semibold">{signature}</span>
      </button>

      <button type="button" class="capsule-btn" onClick={onCycleSubdivision} aria-label="Note subdivision">
        <span class="capsule-label">Sub</span>
        <span class="font-semibold">
          {subdivisionInfo.symbol} {subdivisionInfo.label}
        </span>
      </button>

      <button type="button" class="capsule-btn" onClick={onCycleSound} aria-label="Sound timbre">
        <span class="capsule-label">Tone</span>
        <span class="font-semibold">{soundInfo.label}</span>
      </button>
    </div>
  );
}
