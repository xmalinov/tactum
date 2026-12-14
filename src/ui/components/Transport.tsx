import { t, type Lang } from "../../i18n";
import { PlayIcon, StopIcon } from "./icons";

export interface TransportProps {
  lang: Lang;
  isPlaying: boolean;
  tapRippleKey: number;
  pulseTick: number;
  onTap: () => void;
  onToggle: () => void;
}

export function Transport({
  lang,
  isPlaying,
  tapRippleKey,
  pulseTick,
  onTap,
  onToggle,
}: TransportProps) {
  return (
    <footer class="thumb-zone">
      <button type="button" class="tap-btn" onClick={onTap} aria-label={t(lang, "tapTempo")}>
        {tapRippleKey > 0 && <span key={tapRippleKey} class="tap-ripple" aria-hidden="true" />}
        <span>{t(lang, "tap")}</span>
      </button>

      <button
        type="button"
        class={`play-btn ${isPlaying ? "play-btn--active" : ""}`}
        onClick={onToggle}
        aria-label={t(lang, isPlaying ? "stopMetronome" : "startMetronome")}
      >
        {isPlaying && pulseTick > 0 && (
          <span key={pulseTick} class="play-btn-pulse" aria-hidden="true" />
        )}
        {isPlaying ? (
          <>
            <StopIcon />
            <span class="play-btn-label">{t(lang, "stop")}</span>
          </>
        ) : (
          <>
            <PlayIcon />
            <span class="play-btn-label">{t(lang, "start")}</span>
          </>
        )}
      </button>
    </footer>
  );
}
