import { MAX_BPM, MIN_BPM } from "../../audio/timing";

export { MAX_BPM, MIN_BPM };

export function getItalianTempo(bpm: number): string {
  if (bpm < 60) return "LARGO";
  if (bpm < 90) return "ANDANTE";
  if (bpm < 120) return "MODERATO";
  if (bpm < 168) return "ALLEGRO";
  return "PRESTO";
}
