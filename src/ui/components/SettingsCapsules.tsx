import { useEffect, useRef, useState } from "preact/hooks";
import type { SoundType, Subdivision } from "../../hooks/useMetronomeAudio";
import { t, type Lang } from "../../i18n";
import {
  type TimeSignatureOption,
  SOUND_TYPES,
  SUBDIVISIONS,
  SIGNATURES,
} from "../lib/pattern";

export interface SettingsCapsulesProps {
  lang: Lang;
  signature: TimeSignatureOption;
  subdivision: Subdivision;
  soundType: SoundType;
  volume: number;
  muted: boolean;
  onSelectSignature: (signature: TimeSignatureOption) => void;
  onCycleSubdivision: () => void;
  onSelectSound: (soundType: SoundType) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMuted: () => void;
}

type OpenMenu = "signature" | "tone" | null;

export function SettingsCapsules({
  lang,
  signature,
  subdivision,
  soundType,
  volume,
  muted,
  onSelectSignature,
  onCycleSubdivision,
  onSelectSound,
  onVolumeChange,
  onToggleMuted,
}: SettingsCapsulesProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const signatureTriggerRef = useRef<HTMLButtonElement | null>(null);
  const toneTriggerRef = useRef<HTMLButtonElement | null>(null);
  const signatureMenuRef = useRef<HTMLDivElement | null>(null);
  const tonePopoverRef = useRef<HTMLDivElement | null>(null);

  const subdivisionInfo =
    SUBDIVISIONS.find((item) => item.value === subdivision) ?? SUBDIVISIONS[0]!;
  const soundInfo = SOUND_TYPES.find((item) => item.value === soundType) ?? SOUND_TYPES[0]!;
  const subdivisionLabel = t(lang, subdivisionInfo.labelKey);
  const soundLabel = t(lang, soundInfo.labelKey);
  const volumePercent = Math.round(volume * 100);

  useEffect(() => {
    if (!openMenu) return;
    const trigger = openMenu === "signature" ? signatureTriggerRef.current : toneTriggerRef.current;

    const onPointerDown = (event: Event) => {
      const root = rootRef.current;
      if (root && !root.contains(event.target as Node)) setOpenMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpenMenu(null);
        trigger?.focus();
      } else if (event.key === "Tab") {
        setOpenMenu(null);
        trigger?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    if (openMenu === "signature") {
      const selected = signatureMenuRef.current?.querySelector<HTMLButtonElement>(
        '[role="menuitemradio"][aria-checked="true"]',
      );
      (selected ?? signatureMenuRef.current?.querySelector<HTMLButtonElement>("button"))?.focus();
    } else {
      const selected = tonePopoverRef.current?.querySelector<HTMLButtonElement>(
        '.tone-option[aria-pressed="true"]',
      );
      selected?.focus();
    }

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const handleSignatureMenuKeyDown = (event: KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const options = [
      ...(signatureMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ??
        []),
    ];
    if (options.length === 0) return;
    event.preventDefault();
    const activeIndex = options.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex: number;
    if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = options.length - 1;
    else if (event.key === "ArrowDown") nextIndex = (activeIndex + 1 + options.length) % options.length;
    else nextIndex = (activeIndex - 1 + options.length) % options.length;
    options[nextIndex]?.focus();
  };

  const handleSelectSignature = (nextSignature: TimeSignatureOption) => {
    onSelectSignature(nextSignature);
    setOpenMenu(null);
    signatureTriggerRef.current?.focus();
  };

  return (
    <div class="capsules-row" ref={rootRef}>
      <button
        ref={signatureTriggerRef}
        type="button"
        class={`capsule-btn ${openMenu === "signature" ? "capsule-btn--open" : ""}`}
        onClick={() => setOpenMenu((open) => (open === "signature" ? null : "signature"))}
        aria-expanded={openMenu === "signature"}
        aria-haspopup="menu"
        aria-controls="signature-menu"
        aria-label={t(lang, "timeSignatureValue", { value: signature })}
      >
        <span class="capsule-label">{t(lang, "meter")}</span>
        <span class="tabular-nums font-semibold">{signature}</span>
      </button>

      <button
        type="button"
        class="capsule-btn"
        onClick={onCycleSubdivision}
        aria-label={t(lang, "subdivisionValue", {
          value: `${subdivisionInfo.symbol} ${subdivisionLabel}`,
        })}
      >
        <span class="capsule-label">{t(lang, "sub")}</span>
        <span class="font-semibold">
          {subdivisionInfo.symbol} {subdivisionLabel}
        </span>
      </button>

      <button
        ref={toneTriggerRef}
        type="button"
        class={`capsule-btn ${openMenu === "tone" ? "capsule-btn--open" : ""}`}
        onClick={() => setOpenMenu((open) => (open === "tone" ? null : "tone"))}
        aria-expanded={openMenu === "tone"}
        aria-haspopup="dialog"
        aria-controls="tone-popover"
        aria-label={t(lang, "soundTimbreValue", { value: soundLabel })}
      >
        <span class="capsule-label">{t(lang, "tone")}</span>
        <span class="font-semibold">{soundLabel}</span>
      </button>

      {openMenu === "signature" && (
        <div
          ref={signatureMenuRef}
          id="signature-menu"
          class="popover-menu"
          role="menu"
          aria-label={t(lang, "timeSignature")}
          onKeyDown={handleSignatureMenuKeyDown}
        >
          {SIGNATURES.map((option) => (
            <button
              key={option.label}
              type="button"
              role="menuitemradio"
              aria-checked={signature === option.label}
              class={`popover-option ${signature === option.label ? "popover-option--selected" : ""}`}
              onClick={() => handleSelectSignature(option.label)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {openMenu === "tone" && (
        <div
          ref={tonePopoverRef}
          id="tone-popover"
          class="popover-menu popover-menu--tone"
          role="dialog"
          aria-label={t(lang, "toneDialog")}
        >
          <div class="tone-options" role="group" aria-label={t(lang, "soundTimbre")}>
            {SOUND_TYPES.map((option) => (
              <button
                key={option.value}
                type="button"
                class={`popover-option tone-option ${
                  soundType === option.value ? "popover-option--selected" : ""
                }`}
                aria-pressed={soundType === option.value}
                onClick={() => onSelectSound(option.value)}
              >
                {t(lang, option.labelKey)}
              </button>
            ))}
          </div>

          <label class="volume-control">
            <span class="capsule-label">{t(lang, "volume")}</span>
            <input
              type="range"
              class="volume-slider"
              min="0"
              max="100"
              step="1"
              value={volumePercent}
              aria-label={t(lang, "volumeValue", { value: volumePercent })}
              onInput={(event) =>
                onVolumeChange(Number((event.currentTarget as HTMLInputElement).value) / 100)
              }
            />
          </label>

          <button
            type="button"
            class={`mute-btn ${muted ? "mute-btn--active" : ""}`}
            aria-pressed={muted}
            onClick={onToggleMuted}
          >
            {muted ? t(lang, "muted") : t(lang, "mute")}
          </button>
        </div>
      )}
    </div>
  );
}
