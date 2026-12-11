import { PlayIcon, StopIcon } from "./icons";

export interface TransportProps {
  isPlaying: boolean;
  tapRippleKey: number;
  onTap: () => void;
  onToggle: () => void;
}

export function Transport({ isPlaying, tapRippleKey, onTap, onToggle }: TransportProps) {
  return (
    <footer class="thumb-zone">
      <button type="button" class="tap-btn" onClick={onTap} aria-label="Tap tempo">
        {tapRippleKey > 0 && <span key={tapRippleKey} class="tap-ripple" aria-hidden="true" />}
        <span>TAP</span>
      </button>

      <button
        type="button"
        class={`play-btn ${isPlaying ? "play-btn--active play-btn--pulse" : ""}`}
        onClick={onToggle}
        aria-label={isPlaying ? "Stop metronome" : "Start metronome"}
      >
        {isPlaying ? (
          <>
            <StopIcon />
            <span>STOP</span>
          </>
        ) : (
          <>
            <PlayIcon />
            <span>START</span>
          </>
        )}
      </button>
    </footer>
  );
}
