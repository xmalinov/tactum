import { getItalianTempo } from "../lib/tempo";
import { StepButtons } from "./StepButtons";

export interface TempoDisplayProps {
  bpm: number;
  onStep: (direction: -1 | 1) => void;
}

export function TempoDisplay({ bpm, onStep }: TempoDisplayProps) {
  return (
    <div class="wheel-center">
      <div class="tempo-marking">{getItalianTempo(bpm)}</div>
      <div class="bpm-readout-row">
        <span class="bpm-number tabular-nums">{bpm}</span>
      </div>
      <div class="bpm-unit">BPM</div>
      <StepButtons onStep={onStep} />
    </div>
  );
}
