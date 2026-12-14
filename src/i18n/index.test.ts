import { describe, expect, it } from "vitest";
import { detectLang, dictionaries, t } from "./index";

describe("i18n", () => {
  it("has the same keys in en and ru", () => {
    expect(Object.keys(dictionaries.ru).sort()).toEqual(Object.keys(dictionaries.en).sort());
  });

  it("detects Russian locales and falls back to English", () => {
    expect(detectLang("ru")).toBe("ru");
    expect(detectLang("ru-RU")).toBe("ru");
    expect(detectLang("en-US")).toBe("en");
    expect(detectLang(undefined)).toBe("en");
  });

  it("translates and interpolates parameters", () => {
    expect(t("en", "start")).toBe("START");
    expect(t("ru", "start")).toBe("СТАРТ");
    expect(t("en", "bpmValue", { bpm: 120 })).toBe("120 BPM");
    expect(t("ru", "timeSignatureValue", { value: "4/4" })).toBe("Размер такта, 4/4");
    expect(t("en", "beatLabel", { beat: 2, accent: "mute" })).toBe("Beat 2: mute");
    expect(t("en", "soundSample")).toBe("Sample");
    expect(t("ru", "soundSample")).toBe("Сэмпл");
  });
});
