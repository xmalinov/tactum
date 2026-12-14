import { describe, expect, it } from "vitest";
import { clampTimerMinutes, formatCountdown } from "./timer";

describe("session timer helpers", () => {
  it("clamps timer minutes to 0..120 integers", () => {
    expect(clampTimerMinutes(-5)).toBe(0);
    expect(clampTimerMinutes(12.6)).toBe(13);
    expect(clampTimerMinutes(999)).toBe(120);
    expect(clampTimerMinutes(Number.NaN)).toBe(0);
  });

  it("formats remaining seconds as m:ss", () => {
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(59.2)).toBe("1:00");
    expect(formatCountdown(61)).toBe("1:01");
    expect(formatCountdown(3600)).toBe("60:00");
  });
});
