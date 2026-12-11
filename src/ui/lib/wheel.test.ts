import { describe, expect, it } from "vitest";
import {
  buildWheelGeometry,
  bpmFromWheelDrag,
  shortestAngleDelta,
  wheelProgress,
} from "./wheel";

describe("wheel geometry", () => {
  it("maps BPM to a 0..1 progress", () => {
    expect(wheelProgress(30)).toBe(0);
    expect(wheelProgress(140)).toBeCloseTo(0.5, 9);
    expect(wheelProgress(250)).toBe(1);
  });

  it("puts the thumb at the top of the ring at both ends", () => {
    const min = buildWheelGeometry(30);
    const max = buildWheelGeometry(250);
    expect(min.thumbX).toBeCloseTo(150, 9);
    expect(min.thumbY).toBeCloseTo(28, 9);
    expect(max.thumbX).toBeCloseTo(150, 9);
    expect(max.thumbY).toBeCloseTo(28, 9);
  });

  it("marks ticks up to the current progress", () => {
    const start = buildWheelGeometry(30);
    expect(start.ticks).toHaveLength(44);
    expect(start.ticks.filter((tick) => tick.active)).toHaveLength(1);

    const end = buildWheelGeometry(250);
    expect(end.ticks.every((tick) => tick.active)).toBe(true);
  });

  it("returns an arc circumference for the dash offset", () => {
    const geometry = buildWheelGeometry(140);
    expect(geometry.circumference).toBeCloseTo(2 * Math.PI * 122, 9);
    expect(geometry.strokeDashoffset).toBeCloseTo(geometry.circumference / 2, 9);
  });
});

describe("wheel drag", () => {
  it("normalizes angles across the -PI/PI seam", () => {
    expect(shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 9);
    expect(shortestAngleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2, 9);
  });

  it("turns a full circle into 180 BPM", () => {
    const result = bpmFromWheelDrag(100, 2 * Math.PI);
    expect(result.accumulated).toBe(250);
    expect(result.bpm).toBe(250);
  });

  it("rounds the readout but keeps the fractional accumulator", () => {
    const result = bpmFromWheelDrag(120, Math.PI / 180);
    expect(result.accumulated).toBeCloseTo(120.5, 9);
    expect(result.bpm).toBe(121);
  });

  it("clamps the accumulator to the UI range", () => {
    expect(bpmFromWheelDrag(40, -Math.PI).accumulated).toBe(30);
    expect(bpmFromWheelDrag(30, -Math.PI).bpm).toBe(30);
  });
});
