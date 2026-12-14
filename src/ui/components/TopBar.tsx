import { t, type Lang } from "../../i18n";
import { IconButton } from "./IconButton";
import { PulseIcon, SunIcon } from "./icons";

export interface TopBarProps {
  lang: Lang;
  wakeLockActive: boolean;
  screenPulseEnabled: boolean;
  onToggleWakeLock: () => void;
  onToggleScreenPulse: () => void;
  onToggleLang: () => void;
}

export function TopBar({
  lang,
  wakeLockActive,
  screenPulseEnabled,
  onToggleWakeLock,
  onToggleScreenPulse,
  onToggleLang,
}: TopBarProps) {
  return (
    <div class="top-bar">
      <div class="brand-title">
        <span class="brand-dot" />
        <span>TACTUM</span>
      </div>

      <div class="flex items-center gap-2 top-actions">
        <IconButton
          label={t(lang, "wakeLock")}
          active={wakeLockActive}
          onClick={onToggleWakeLock}
        >
          <SunIcon />
        </IconButton>
        <IconButton
          label={t(lang, "screenPulse")}
          active={screenPulseEnabled}
          onClick={onToggleScreenPulse}
        >
          <PulseIcon />
        </IconButton>
        <button
          type="button"
          class="icon-toggle lang-toggle"
          onClick={onToggleLang}
          aria-label={`${t(lang, "language")}: ${lang.toUpperCase()}`}
          title={t(lang, "language")}
        >
          <span aria-hidden="true">{lang.toUpperCase()}</span>
        </button>
      </div>
    </div>
  );
}
