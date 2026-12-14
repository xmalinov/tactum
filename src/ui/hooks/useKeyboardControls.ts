import { useEffect } from "preact/hooks";

export interface KeyboardControlsOptions {
  onToggle: () => void;
  onStep: (direction: -1 | 1) => void;
}

export function useKeyboardControls({ onToggle, onStep }: KeyboardControlsOptions): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target;
      const isTempoSlider =
        typeof (target as Element | null)?.closest === "function" &&
        (target as Element).closest('[role="slider"]') !== null;
      if (event.code === "Space" && (target === document.body || isTempoSlider)) {
        event.preventDefault();
        onToggle();
      } else if (event.code === "ArrowUp" || event.code === "ArrowRight") {
        onStep(1);
      } else if (event.code === "ArrowDown" || event.code === "ArrowLeft") {
        onStep(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onToggle, onStep]);
}
