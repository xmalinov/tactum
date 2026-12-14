import { describe, expect, it } from "vitest";
import {
  MAX_BPM,
  MIN_BPM,
  TAP_WINDOW_MS,
  beatIntervalSeconds,
  clampBpm,
  recordTap,
  subdivisionStepSeconds,
} from "./timing";

describe("clampBpm", () => {
  it("clamps BPM between 30 and 250 and rounds to integer", () => {
    expect(clampBpm(10)).toBe(30);
    expect(clampBpm(30)).toBe(30);
    expect(clampBpm(120.4)).toBe(120);
    expect(clampBpm(250)).toBe(250);
    expect(clampBpm(320)).toBe(250);
  });

  it("uses one BPM range and a two-second tap window", () => {
    expect(MIN_BPM).toBe(30);
    expect(MAX_BPM).toBe(250);
    expect(TAP_WINDOW_MS).toBe(2000);
  });
});

describe("beat grid timing", () => {
  it("converts bpm to beat and subdivision intervals", () => {
    expect(beatIntervalSeconds(120)).toBeCloseTo(0.5, 9);
    expect(beatIntervalSeconds(60)).toBeCloseTo(1, 9);
    expect(subdivisionStepSeconds(60, 3)).toBeCloseTo(1 / 3, 9);
    expect(subdivisionStepSeconds(120, 4)).toBeCloseTo(0.125, 9);
  });

  it("clamps bpm before computing intervals", () => {
    expect(beatIntervalSeconds(10)).toBeCloseTo(2, 9);
    expect(subdivisionStepSeconds(500, 2)).toBeCloseTo(0.12, 9);
  });
});

describe("recordTap", () => {
  it("ignores a single tap", () => {
    expect(recordTap([], 1000)).toEqual({ taps: [1000], bpm: null });
  });

  it("takes bpm from the average interval", () => {
    expect(recordTap([0], 500).bpm).toBe(120);
  });

  it("averages uneven intervals and rounds to an integer", () => {
    expect(recordTap([0, 500], 900).bpm).toBe(133);
  });

  it("drops taps older than two seconds", () => {
    expect(recordTap([1, 1999], 2000).taps).toEqual([1, 1999, 2000]);
    expect(recordTap([0, 2000], 2001).taps).toEqual([2000, 2001]);
    expect(recordTap([0], 2300)).toEqual({ taps: [2300], bpm: null });
    expect(recordTap([0, 3000], 4000)).toEqual({ taps: [3000, 4000], bpm: 60 });
  });

  it("keeps only the last four taps", () => {
    const result = recordTap([0, 250, 500, 750], 1000);
    expect(result.taps).toEqual([250, 500, 750, 1000]);
  });

  it("clamps the result to the UI range", () => {
    expect(recordTap([0], 100).bpm).toBe(250);
    expect(recordTap([0], 1999).bpm).toBe(30);
  });
});
