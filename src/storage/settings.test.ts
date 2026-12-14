// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SETTINGS_STORAGE_KEY,
  createDefaultSettings,
  loadSettings,
  saveSettings,
  validateSettings,
} from "./settings";

describe("settings storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns defaults when storage is empty", () => {
    const loaded = loadSettings();
    expect(loaded.bpm).toBe(120);
    expect(loaded.signature).toBe("4/4");
    expect(loaded.beatAccents).toEqual(["strong", "normal", "normal", "normal"]);
    expect(loaded.timerMinutes).toBe(0);
  });

  it("restores additive meter presets and validates the timer range", () => {
    const preset = {
      ...createDefaultSettings("en"),
      signature: "7/8 3+2+2" as const,
      beatAccents: ["strong", "normal", "normal", "strong", "normal", "strong", "normal"] as (
        | "strong"
        | "normal"
        | "mute"
      )[],
      timerMinutes: 45,
    };
    saveSettings(preset);
    expect(loadSettings()).toEqual(preset);

    expect(validateSettings({ timerMinutes: 500 }).timerMinutes).toBe(120);
    expect(validateSettings({ timerMinutes: -3 }).timerMinutes).toBe(0);
    expect(validateSettings({ timerMinutes: "soon" }).timerMinutes).toBe(0);
  });

  it("round-trips all settings including accents and language", () => {
    const settings = {
      bpm: 90,
      signature: "3/4" as const,
      subdivision: 3 as const,
      volume: 0.4,
      muted: true,
      soundType: "pulse" as const,
      lang: "ru" as const,
      beatAccents: ["strong", "mute", "normal"] as ("strong" | "normal" | "mute")[],
      timerMinutes: 25,
    };
    saveSettings(settings);
    expect(loadSettings()).toEqual(settings);
  });

  it("accepts and restores the sample timbre", () => {
    const settings = { ...createDefaultSettings("en"), soundType: "sample" as const };
    saveSettings(settings);
    expect(loadSettings().soundType).toBe("sample");
    expect(validateSettings({ soundType: "sample" }).soundType).toBe("sample");
  });

  it("falls back to defaults for broken JSON or wrong shape", () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, "{not json");
    expect(loadSettings().bpm).toBe(120);

    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify("nope"));
    expect(loadSettings().signature).toBe("4/4");
  });

  it("validates individual fields and resizes accents to the meter", () => {
    const validated = validateSettings({
      bpm: 999,
      signature: "7/8",
      subdivision: 9,
      volume: 4,
      muted: "yes",
      soundType: "bell",
      lang: "de",
      beatAccents: ["strong", "mute"],
    });

    expect(validated.bpm).toBe(250);
    expect(validated.subdivision).toBe(1);
    expect(validated.volume).toBe(1);
    expect(validated.muted).toBe(false);
    expect(validated.soundType).toBe("wood");
    expect(validated.lang).toBe("en");
    expect(validated.beatAccents).toEqual([
      "strong",
      "mute",
      "normal",
      "normal",
      "normal",
      "normal",
      "normal",
    ]);
  });

  it("replaces invalid accent arrays with defaults", () => {
    const validated = validateSettings({
      signature: "3/4",
      beatAccents: ["strong", "bogus", "normal"],
    });
    expect(validated.beatAccents).toEqual(["strong", "normal", "normal"]);
  });

  it("keeps working without localStorage access", () => {
    const storage = {
      getItem: vi.fn(() => {
        throw new Error("denied");
      }),
      setItem: vi.fn(() => {
        throw new Error("denied");
      }),
    };
    vi.stubGlobal("localStorage", storage);

    expect(loadSettings().bpm).toBe(120);
    expect(() => saveSettings(createDefaultSettings("en"))).not.toThrow();
  });
});
