// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { BeatOrbs } from "./BeatOrbs";
import { mount, click } from "../test-render";

const accents = ["strong", "normal", "mute", "normal"] as const;

describe("BeatOrbs", () => {
  it("renders one button per beat with accent labels", () => {
    const { container } = mount(
      <BeatOrbs
        lang="en"
        accents={[...accents]}
        currentBeat={-1}
        isPlaying={false}
        onCycle={() => {}}
      />,
    );

    const buttons = container.querySelectorAll("button");
    expect(buttons).toHaveLength(4);
    expect(buttons[0]!.getAttribute("aria-label")).toBe("Beat 1: strong");
    expect(buttons[2]!.getAttribute("aria-label")).toBe("Beat 3: mute");
    expect([...container.querySelectorAll(".beat-orb")].map((orb) => orb.getAttribute("data-beat"))).toEqual(
      ["1", "2", "3", "4"],
    );
  });

  it("translates accent labels", () => {
    const { container } = mount(
      <BeatOrbs
        lang="ru"
        accents={[...accents]}
        currentBeat={-1}
        isPlaying={false}
        onCycle={() => {}}
      />,
    );

    expect(container.querySelector("button")!.getAttribute("aria-label")).toBe("Доля 1: сильная");
  });

  it("shows preset classes while stopped", () => {
    const { container } = mount(
      <BeatOrbs
        lang="en"
        accents={[...accents]}
        currentBeat={0}
        isPlaying={false}
        onCycle={() => {}}
      />,
    );

    expect(container.querySelectorAll(".beat-orb--preset-strong")).toHaveLength(1);
    expect(container.querySelectorAll(".beat-orb--active-strong")).toHaveLength(0);
  });

  it("highlights the current beat while playing", () => {
    const { container } = mount(
      <BeatOrbs
        lang="en"
        accents={[...accents]}
        currentBeat={1}
        isPlaying
        onCycle={() => {}}
      />,
    );

    expect(container.querySelectorAll(".beat-orb--active-normal")).toHaveLength(1);
  });

  it("reports the clicked beat index", () => {
    const onCycle = vi.fn();
    const { container } = mount(
      <BeatOrbs
        lang="en"
        accents={[...accents]}
        currentBeat={-1}
        isPlaying={false}
        onCycle={onCycle}
      />,
    );

    click(container.querySelectorAll("button")[2]!);

    expect(onCycle).toHaveBeenCalledWith(2);
  });
});
