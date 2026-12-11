import { useCallback, useEffect, useRef } from "preact/hooks";

const HOLD_DELAY_MS = 320;
const HOLD_REPEAT_MS = 65;

export function useHoldRepeat(onStep: (direction: -1 | 1) => void): {
  startHold: (direction: -1 | 1) => void;
  stopHold: () => void;
} {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopHold = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startHold = useCallback(
    (direction: -1 | 1) => {
      stopHold();
      onStep(direction);
      timeoutRef.current = setTimeout(() => {
        intervalRef.current = setInterval(() => onStep(direction), HOLD_REPEAT_MS);
      }, HOLD_DELAY_MS);
    },
    [onStep, stopHold],
  );

  useEffect(() => stopHold, [stopHold]);

  return { startHold, stopHold };
}
