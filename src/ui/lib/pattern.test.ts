import { describe, expect, it } from "vitest";
import {
  accentsOf,
  beatsOf,
  createDefaultAccents,
  nextAccent,
  nextSubdivision,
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
    expect(beatsOf("8/4")).toBe(8);
    expect(beatsOf("9/8")).toBe(9);
    expect(beatsOf("5/4 2+3")).toBe(5);
    expect(beatsOf("7/8 3+2+2")).toBe(7);
  });

  it("returns grouped accent presets for additive meters", () => {
    expect(accentsOf("5/4 2+3")).toEqual(["strong", "normal", "strong", "normal", "normal"]);
    expect(accentsOf("5/4 3+2")).toEqual(["strong", "normal", "normal", "strong", "normal"]);
    expect(accentsOf("7/8 3+4")).toEqual([
      "strong",
      "normal",
      "normal",
      "strong",
      "normal",
      "normal",
      "normal",
    ]);
    expect(accentsOf("7/8 4+3")).toEqual([
      "strong",
      "normal",
      "normal",
      "normal",
      "strong",
      "normal",
      "normal",
    ]);
    expect(accentsOf("7/8 3+2+2")).toEqual([
      "strong",
      "normal",
      "normal",
      "strong",
      "normal",
      "strong",
      "normal",
    ]);
    expect(accentsOf("4/4")).toBeNull();
  });
});

describe("setting cycles", () => {
  it("cycles subdivisions 1..4", () => {
    expect(nextSubdivision(1)).toBe(2);
    expect(nextSubdivision(3)).toBe(4);
    expect(nextSubdivision(4)).toBe(1);
  });
});
