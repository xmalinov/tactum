import { useHoldRepeat } from "../hooks/useHoldRepeat";
import { MinusIcon, PlusIcon } from "./icons";

export interface StepButtonsProps {
  onStep: (direction: -1 | 1) => void;
}

export function StepButtons({ onStep }: StepButtonsProps) {
  const { startHold, stopHold } = useHoldRepeat(onStep);

  return (
    <div class="step-controls">
      <button
        type="button"
        class="step-btn"
        onPointerDown={() => startHold(-1)}
        onClick={(event) => {
          if (event.detail === 0) onStep(-1);
        }}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        aria-label="Decrease BPM"
      >
        <MinusIcon />
      </button>

      <button
        type="button"
        class="step-btn"
        onPointerDown={() => startHold(1)}
        onClick={(event) => {
          if (event.detail === 0) onStep(1);
        }}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        aria-label="Increase BPM"
      >
        <PlusIcon />
      </button>
    </div>
  );
}
