import { t, type Lang } from "../../i18n";
import { getItalianTempo } from "../lib/tempo";
import { StepButtons } from "./StepButtons";

export interface TempoDisplayProps {
  lang: Lang;
  bpm: number;
  onStep: (direction: -1 | 1) => void;
}

export function TempoDisplay({ lang, bpm, onStep }: TempoDisplayProps) {
  return (
    <div class="wheel-center">
      <div class="tempo-marking">{getItalianTempo(bpm)}</div>
      <div class="bpm-readout-row">
        <span class="bpm-number tabular-nums">{bpm}</span>
      </div>
      <div class="bpm-unit">{t(lang, "tempoUnit")}</div>
      <StepButtons lang={lang} onStep={onStep} />
    </div>
  );
}
