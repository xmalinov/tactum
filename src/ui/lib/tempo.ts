export const MIN_BPM = 30;
export const MAX_BPM = 250;

export function getItalianTempo(bpm: number): string {
  if (bpm < 60) return "LARGO";
  if (bpm < 90) return "ANDANTE";
  if (bpm < 120) return "MODERATO";
  if (bpm < 168) return "ALLEGRO";
  return "PRESTO";
}
