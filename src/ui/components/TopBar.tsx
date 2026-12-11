import { IconButton } from "./IconButton";
import { PulseIcon, SunIcon } from "./icons";

export interface TopBarProps {
  wakeLockActive: boolean;
  screenPulseEnabled: boolean;
  onToggleWakeLock: () => void;
  onToggleScreenPulse: () => void;
}

export function TopBar({
  wakeLockActive,
  screenPulseEnabled,
  onToggleWakeLock,
  onToggleScreenPulse,
}: TopBarProps) {
  return (
    <div class="top-bar">
      <div class="brand-title">
        <span class="brand-dot" />
        <span>TACTUM</span>
      </div>

      <div class="flex items-center gap-2">
        <IconButton label="Wake Lock" active={wakeLockActive} onClick={onToggleWakeLock}>
          <SunIcon />
        </IconButton>
        <IconButton label="Screen Pulse" active={screenPulseEnabled} onClick={onToggleScreenPulse}>
          <PulseIcon />
        </IconButton>
      </div>
    </div>
  );
}
