import { useEffect } from "preact/hooks";

export interface KeyboardControlsOptions {
  onToggle: () => void;
  onStep: (direction: -1 | 1) => void;
}

function closest(target: EventTarget | null, selector: string): Element | null {
  const candidate = target as Element | null;
  return typeof candidate?.closest === "function" ? candidate.closest(selector) : null;
}

export function useKeyboardControls({ onToggle, onStep }: KeyboardControlsOptions): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      const isTempoSlider = closest(target, '[role="slider"]') !== null;
      const isFormControl =
        closest(target, 'input, textarea, select, [contenteditable="true"]') !== null;
      const isInOverlay = closest(target, '[role="menu"], [role="dialog"]') !== null;

      if (event.code === "Space") {
        if (event.repeat) return;
        if (target === document.body || isTempoSlider) {
          event.preventDefault();
          onToggle();
        }
      } else if (event.code === "ArrowUp" || event.code === "ArrowRight") {
        if (isFormControl || isInOverlay) return;
        onStep(1);
      } else if (event.code === "ArrowDown" || event.code === "ArrowLeft") {
        if (isFormControl || isInOverlay) return;
        onStep(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onToggle, onStep]);
}
