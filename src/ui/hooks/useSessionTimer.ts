import { useEffect, useRef, useState } from "preact/hooks";
import { clampTimerMinutes } from "../lib/timer";

export interface UseSessionTimerOptions {
  minutes: number;
  active: boolean;
  onExpire: () => void;
}

export function useSessionTimer({
  minutes,
  active,
  onExpire,
}: UseSessionTimerOptions): number {
  const duration = clampTimerMinutes(minutes);
  const [remainingSeconds, setRemainingSeconds] = useState(duration * 60);
  const onExpireRef = useRef(onExpire);
  const expiredRef = useRef(false);
  onExpireRef.current = onExpire;

  useEffect(() => {
    expiredRef.current = false;
    if (!active || duration <= 0) {
      setRemainingSeconds(duration * 60);
      return;
    }

    const deadline = Date.now() + duration * 60_000;
    setRemainingSeconds(duration * 60);
    const update = () => {
      const leftMs = deadline - Date.now();
      setRemainingSeconds(Math.max(0, Math.ceil(leftMs / 1000)));
      if (leftMs <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current();
      }
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [active, duration]);

  return remainingSeconds;
}
