import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { t, type Lang } from "../../i18n";
import { MAX_BPM, MIN_BPM } from "../lib/tempo";
import { bpmFromWheelDrag, buildWheelGeometry, shortestAngleDelta } from "../lib/wheel";

export interface TempoWheelProps {
  lang: Lang;
  bpm: number;
  isPlaying: boolean;
  pulseTick: number;
  onBpmChange: (bpm: number) => void;
  children: ComponentChildren;
}

function angleAt(svg: SVGSVGElement, clientX: number, clientY: number): number {
  const rect = svg.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  return Math.atan2(clientY - centerY, clientX - centerX);
}

export function TempoWheel({
  lang,
  bpm,
  isPlaying,
  pulseTick,
  onBpmChange,
  children,
}: TempoWheelProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastAngleRef = useRef<number | null>(null);
  const accumulatedBpmRef = useRef(bpm);

  useEffect(() => {
    if (!draggingRef.current) accumulatedBpmRef.current = bpm;
  }, [bpm]);

  const geometry = useMemo(() => buildWheelGeometry(bpm), [bpm]);

  const handlePointerDown = (event: PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
    activePointerIdRef.current = event.pointerId ?? 0;
    svg.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    lastAngleRef.current = angleAt(svg, event.clientX, event.clientY);
    accumulatedBpmRef.current = bpm;
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!draggingRef.current || lastAngleRef.current === null) return;
    if (
      activePointerIdRef.current !== null &&
      event.pointerId !== undefined &&
      event.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    const svg = svgRef.current;
    if (!svg) return;

    const angle = angleAt(svg, event.clientX, event.clientY);
    const next = bpmFromWheelDrag(
      accumulatedBpmRef.current,
      shortestAngleDelta(lastAngleRef.current, angle),
    );
    lastAngleRef.current = angle;
    accumulatedBpmRef.current = next.accumulated;
    onBpmChange(next.bpm);
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (
      activePointerIdRef.current !== null &&
      event.pointerId !== undefined &&
      event.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    const svg = svgRef.current;
    if (svg?.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
    draggingRef.current = false;
    activePointerIdRef.current = null;
    lastAngleRef.current = null;
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    let delta = 0;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") delta = 1;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") delta = -1;
    if (event.key === "PageUp") delta = 10;
    if (event.key === "PageDown") delta = -10;
    if (event.key === "Home") {
      event.preventDefault();
      onBpmChange(MIN_BPM);
    } else if (event.key === "End") {
      event.preventDefault();
      onBpmChange(MAX_BPM);
    } else if (delta !== 0) {
      event.preventDefault();
      onBpmChange(Math.max(MIN_BPM, Math.min(MAX_BPM, bpm + delta)));
    }
  };

  return (
    <div class="wheel-container">
      <svg
        ref={svgRef}
        class="wheel-svg"
        viewBox="0 0 300 300"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        role="slider"
        tabindex={0}
        aria-label={t(lang, "tempoBpm")}
        aria-valuetext={t(lang, "bpmValue", { bpm })}
        aria-valuemin={MIN_BPM}
        aria-valuemax={MAX_BPM}
        aria-valuenow={bpm}
      >
        <defs>
          <filter id="amber-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="0" stdDeviation="5" flood-color="#FF5500" flood-opacity="0.85" />
          </filter>
        </defs>

        {isPlaying && pulseTick > 0 && bpm <= 180 && (
          <circle
            key={pulseTick}
            cx="150"
            cy="150"
            r={geometry.radius}
            fill="none"
            stroke="#FF5500"
            class="wheel-ripple"
          />
        )}

        {geometry.ticks.map((tick, index) => (
          <line
            key={index}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.active ? "#FF5500" : "#5F5F68"}
            stroke-width={tick.isMajor ? "2" : "1.25"}
            stroke-linecap="round"
          />
        ))}

        <text class="wheel-endpoint-label wheel-min-label" x="72" y="286" text-anchor="middle">
          30
        </text>
        <text class="wheel-endpoint-label wheel-max-label" x="228" y="286" text-anchor="middle">
          250
        </text>

        <circle
          cx="150"
          cy="150"
          r={geometry.radius}
          fill="rgba(20, 20, 24, 0.65)"
          stroke="rgba(255, 255, 255, 0.08)"
          stroke-width="6"
          stroke-dasharray={`${geometry.arcLength} ${geometry.circumference - geometry.arcLength}`}
          transform="rotate(120 150 150)"
        />

        <circle
          cx="150"
          cy="150"
          r={geometry.radius}
          fill="none"
          stroke="#FF5500"
          stroke-width="6"
          stroke-linecap="round"
          stroke-dasharray={`${geometry.arcLength} ${geometry.circumference}`}
          stroke-dashoffset={geometry.strokeDashoffset}
          transform="rotate(120 150 150)"
          filter="url(#amber-glow)"
        />

        <circle
          cx={geometry.thumbX}
          cy={geometry.thumbY}
          r="10"
          fill="#FF5500"
          stroke="#FAFAFA"
          stroke-width="2.5"
          filter="url(#amber-glow)"
        />
      </svg>

      {children}
    </div>
  );
}
