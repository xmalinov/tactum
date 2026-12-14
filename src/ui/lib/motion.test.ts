import { describe, expect, it } from "vitest";
import { canStartScreenPulse } from "./motion";

describe("screen pulse timing", () => {
  it("limits flashes to three per second", () => {
    expect(canStartScreenPulse(1000, Number.NEGATIVE_INFINITY)).toBe(true);
    expect(canStartScreenPulse(1333, 1000)).toBe(false);
    expect(canStartScreenPulse(1334, 1000)).toBe(true);
  });
});
