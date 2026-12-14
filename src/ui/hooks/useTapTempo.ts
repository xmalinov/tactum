import { useCallback, useRef, useState } from "preact/hooks";
import { recordTap } from "../../audio/timing";

export function useTapTempo(onBpm: (bpm: number) => void): {
  tap: () => void;
  tapRippleKey: number;
} {
  const tapsRef = useRef<number[]>([]);
  const [tapRippleKey, setTapRippleKey] = useState(0);

  const tap = useCallback(() => {
    setTapRippleKey((key) => key + 1);
    const result = recordTap(tapsRef.current, performance.now());
    tapsRef.current = result.taps;
    if (result.bpm !== null) onBpm(result.bpm);
  }, [onBpm]);

  return { tap, tapRippleKey };
}
