import { useEffect } from "preact/hooks";

export interface KeyboardControlsOptions {
  onToggle: () => void;
  onStep: (direction: -1 | 1) => void;
}

export function useKeyboardControls({ onToggle, onStep }: KeyboardControlsOptions): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && event.target === document.body) {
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
