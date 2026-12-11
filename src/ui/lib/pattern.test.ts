import { describe, expect, it } from "vitest";
import {
  beatsOf,
  createDefaultAccents,
  nextAccent,
  nextSoundType,
  nextSubdivision,
  recordTap,
  resizeAccents,
} from "./pattern";

describe("beat accents", () => {
  it("makes the first beat strong by default", () => {
    expect(createDefaultAccents(4)).toEqual(["strong", "normal", "normal", "normal"]);
  });

  it("cycles strong, normal, mute", () => {
    expect(nextAccent("strong")).toBe("normal");
    expect(nextAccent("normal")).toBe("mute");
    expect(nextAccent("mute")).toBe("strong");
  });

  it("keeps existing accents when the meter grows and fills the rest", () => {
    expect(resizeAccents(["strong", "mute"], 5)).toEqual([
      "strong",
      "mute",
      "normal",
      "normal",
      "normal",
    ]);
  });

  it("truncates accents when the meter shrinks", () => {
    expect(resizeAccents(["strong", "normal", "mute", "normal"], 3)).toEqual([
      "strong",
      "normal",
      "mute",
    ]);
  });

  it("maps every meter label to its beat count", () => {
    expect(beatsOf("4/4")).toBe(4);
    expect(beatsOf("3/4")).toBe(3);
    expect(beatsOf("6/8")).toBe(6);
    expect(beatsOf("5/4")).toBe(5);
    expect(beatsOf("7/8")).toBe(7);
  });
});

describe("setting cycles", () => {
  it("cycles subdivisions 1..4", () => {
    expect(nextSubdivision(1)).toBe(2);
    expect(nextSubdivision(3)).toBe(4);
    expect(nextSubdivision(4)).toBe(1);
  });

  it("cycles timbres wood, pulse, click", () => {
    expect(nextSoundType("wood")).toBe("pulse");
    expect(nextSoundType("pulse")).toBe("click");
    expect(nextSoundType("click")).toBe("wood");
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

  it("drops taps older than the window", () => {
    const result = recordTap([0, 3000], 4000);
    expect(result.bpm).toBe(60);
    expect(result.taps).toEqual([3000, 4000]);
  });

  it("keeps only the last four taps", () => {
    const result = recordTap([0, 250, 500, 750], 1000);
    expect(result.taps).toEqual([250, 500, 750, 1000]);
  });

  it("clamps the result to the UI range", () => {
    expect(recordTap([0], 100).bpm).toBe(250);
    expect(recordTap([0], 2400).bpm).toBe(30);
  });
});
