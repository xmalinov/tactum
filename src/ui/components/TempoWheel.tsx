import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { MAX_BPM, MIN_BPM } from "../lib/tempo";
import { bpmFromWheelDrag, buildWheelGeometry, shortestAngleDelta } from "../lib/wheel";

export interface TempoWheelProps {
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

export function TempoWheel({ bpm, isPlaying, pulseTick, onBpmChange, children }: TempoWheelProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const lastAngleRef = useRef<number | null>(null);
  const accumulatedBpmRef = useRef(bpm);

  useEffect(() => {
    if (!draggingRef.current) accumulatedBpmRef.current = bpm;
  }, [bpm]);

  const geometry = useMemo(() => buildWheelGeometry(bpm), [bpm]);

  const handlePointerDown = (event: PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    lastAngleRef.current = angleAt(svg, event.clientX, event.clientY);
    accumulatedBpmRef.current = bpm;
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!draggingRef.current || lastAngleRef.current === null) return;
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
    const svg = svgRef.current;
    if (svg?.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
    draggingRef.current = false;
    lastAngleRef.current = null;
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
        role="slider"
        aria-label="Tempo BPM"
        aria-valuemin={MIN_BPM}
        aria-valuemax={MAX_BPM}
        aria-valuenow={bpm}
      >
        <defs>
          <filter id="amber-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="0" stdDeviation="5" flood-color="#FF5500" flood-opacity="0.85" />
          </filter>
        </defs>

        {isPlaying && pulseTick > 0 && (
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
            stroke={tick.active ? "#FF5500" : "#27272A"}
            stroke-width={tick.isMajor ? "2" : "1.25"}
            stroke-linecap="round"
          />
        ))}

        <circle
          cx="150"
          cy="150"
          r={geometry.radius}
          fill="rgba(20, 20, 24, 0.65)"
          stroke="rgba(255, 255, 255, 0.08)"
          stroke-width="6"
        />

        <circle
          cx="150"
          cy="150"
          r={geometry.radius}
          fill="none"
          stroke="#FF5500"
          stroke-width="6"
          stroke-linecap="round"
          stroke-dasharray={geometry.circumference}
          stroke-dashoffset={geometry.strokeDashoffset}
          transform="rotate(-90 150 150)"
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
