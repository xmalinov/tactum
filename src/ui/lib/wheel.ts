import { MAX_BPM, MIN_BPM } from "./tempo";

export const WHEEL_RADIUS = 122;
export const WHEEL_CENTER = 150;
export const WHEEL_TICK_COUNT = 44;
export const WHEEL_START_ANGLE_DEGREES = 120;
export const WHEEL_SWEEP_DEGREES = 300;

export interface WheelTick {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
  isMajor: boolean;
}

export interface WheelGeometry {
  progress: number;
  radius: number;
  circumference: number;
  arcLength: number;
  strokeDashoffset: number;
  thumbX: number;
  thumbY: number;
  ticks: WheelTick[];
}

function clamp(value: number): number {
  return Math.max(MIN_BPM, Math.min(MAX_BPM, value));
}

export function wheelProgress(bpm: number): number {
  return (bpm - MIN_BPM) / (MAX_BPM - MIN_BPM);
}

export function shortestAngleDelta(previous: number, next: number): number {
  let delta = next - previous;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function bpmFromWheelDrag(
  accumulatedBpm: number,
  deltaAngle: number,
): { accumulated: number; bpm: number } {
  const sweepRadians = (WHEEL_SWEEP_DEGREES * Math.PI) / 180;
  const accumulated = clamp(accumulatedBpm + (deltaAngle / sweepRadians) * (MAX_BPM - MIN_BPM));
  return { accumulated, bpm: Math.round(accumulated) };
}

export function buildWheelGeometry(bpm: number): WheelGeometry {
  const progress = wheelProgress(bpm);
  const radius = WHEEL_RADIUS;
  const circumference = 2 * Math.PI * radius;
  const arcLength = (circumference * WHEEL_SWEEP_DEGREES) / 360;
  const thumbAngle =
    ((WHEEL_START_ANGLE_DEGREES + progress * WHEEL_SWEEP_DEGREES) * Math.PI) / 180;

  const ticks = Array.from({ length: WHEEL_TICK_COUNT }, (_, index): WheelTick => {
    const ratio = index / WHEEL_TICK_COUNT;
    const angle =
      ((WHEEL_START_ANGLE_DEGREES + ratio * WHEEL_SWEEP_DEGREES) * Math.PI) / 180;
    const isMajor = index % 4 === 0;
    const inner = isMajor ? 133 : 135;
    const outer = isMajor ? 142 : 140;
    return {
      x1: WHEEL_CENTER + inner * Math.cos(angle),
      y1: WHEEL_CENTER + inner * Math.sin(angle),
      x2: WHEEL_CENTER + outer * Math.cos(angle),
      y2: WHEEL_CENTER + outer * Math.sin(angle),
      active: ratio <= progress + 0.005,
      isMajor,
    };
  });

  return {
    progress,
    radius,
    circumference,
    arcLength,
    strokeDashoffset: arcLength * (1 - progress),
    thumbX: WHEEL_CENTER + radius * Math.cos(thumbAngle),
    thumbY: WHEEL_CENTER + radius * Math.sin(thumbAngle),
    ticks,
  };
}
