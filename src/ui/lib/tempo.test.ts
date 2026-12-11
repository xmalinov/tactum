import { describe, expect, it } from "vitest";
import { getItalianTempo, MIN_BPM, MAX_BPM } from "./tempo";

describe("getItalianTempo", () => {
  it("returns matching traditional tempo label for BPM ranges", () => {
    expect(getItalianTempo(45)).toBe("LARGO");
    expect(getItalianTempo(76)).toBe("ANDANTE");
    expect(getItalianTempo(108)).toBe("MODERATO");
    expect(getItalianTempo(140)).toBe("ALLEGRO");
    expect(getItalianTempo(190)).toBe("PRESTO");
  });

  it("keeps the UI range from SPEC", () => {
    expect(MIN_BPM).toBe(30);
    expect(MAX_BPM).toBe(250);
  });
});
