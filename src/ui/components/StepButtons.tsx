import { t, type Lang } from "../../i18n";
import { useHoldRepeat } from "../hooks/useHoldRepeat";
import { MinusIcon, PlusIcon } from "./icons";

export interface StepButtonsProps {
  lang: Lang;
  onStep: (direction: -1 | 1) => void;
}

export function StepButtons({ lang, onStep }: StepButtonsProps) {
  const { startHold, stopHold } = useHoldRepeat(onStep);

  const handlePointerDown = (direction: -1 | 1) => (event: PointerEvent) => {
    if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
    startHold(direction);
  };

  return (
    <div class="step-controls">
      <button
        type="button"
        class="step-btn"
        onPointerDown={handlePointerDown(-1)}
        onClick={(event) => {
          if (event.detail === 0) onStep(-1);
        }}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        aria-label={t(lang, "decreaseBpm")}
      >
        <MinusIcon />
      </button>

      <button
        type="button"
        class="step-btn"
        onPointerDown={handlePointerDown(1)}
        onClick={(event) => {
          if (event.detail === 0) onStep(1);
        }}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        aria-label={t(lang, "increaseBpm")}
      >
        <PlusIcon />
      </button>
    </div>
  );
}
