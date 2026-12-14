// @vitest-environment happy-dom
import { act } from "preact/test-utils";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "./app";
import { click, mount, press } from "./test-render";

function optionWithText(container: HTMLElement, text: string): Element {
  const option = [...container.querySelectorAll(".popover-option")].find(
    (element) => element.textContent === text,
  );
  if (!option) throw new Error(`option ${text} not found`);
  return option;
}

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders the metronome screen", () => {
    const { container } = mount(<App />);

    expect(container.textContent).toContain("TACTUM");
    expect(container.querySelector('[role="slider"]')).not.toBeNull();
    expect(container.querySelectorAll(".beat-orb")).toHaveLength(4);
    expect(container.querySelector('[aria-label="Start metronome"]')).not.toBeNull();
  });

  it("rebuilds beat orbs when the meter changes", () => {
    const { container } = mount(<App />);

    click(container.querySelector('[aria-label^="Time signature"]')!);
    click(optionWithText(container, "3/4"));

    expect(container.querySelectorAll(".beat-orb")).toHaveLength(3);
  });

  it("applies grouped accents for additive meters", () => {
    const { container } = mount(<App />);

    click(container.querySelector('[aria-label^="Time signature"]')!);
    click(optionWithText(container, "5/4 2+3"));

    const orbs = [...container.querySelectorAll(".beat-orb-btn")];
    expect(orbs).toHaveLength(5);
    expect(orbs.map((orb) => orb.getAttribute("aria-label"))).toEqual([
      "Beat 1: strong",
      "Beat 2: normal",
      "Beat 3: strong",
      "Beat 4: normal",
      "Beat 5: normal",
    ]);
  });

  it("sets the practice timer and saves it to storage", () => {
    const { container } = mount(<App />);

    click(container.querySelector('[aria-label="Practice timer, Off"]')!);
    const slider = container.querySelector('#timer-popover input[type="range"]') as HTMLInputElement;
    act(() => {
      slider.value = "45";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(container.querySelector('[aria-label="Practice timer, 45 min"]')).not.toBeNull();
    expect(localStorage.getItem("tactum.settings")).toContain('"timerMinutes":45');
  });

  it("changes BPM with the keyboard", () => {
    const { container } = mount(<App />);

    press("ArrowUp");
    expect(container.querySelector(".bpm-number")!.textContent).toBe("121");

    press("ArrowDown");
    expect(container.querySelector(".bpm-number")!.textContent).toBe("120");
  });

  it("changes BPM only once when an arrow is pressed on the wheel", () => {
    const { container } = mount(<App />);
    const slider = container.querySelector('[role="slider"]')!;

    act(() => {
      slider.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          code: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(container.querySelector(".bpm-number")!.textContent).toBe("121");
  });

  it("switches the UI language and updates the document language", () => {
    const { container } = mount(<App />);

    click(container.querySelector('[aria-label="Language: EN"]')!);

    expect(container.querySelector('[aria-label="Запустить метроном"]')).not.toBeNull();
    expect(container.textContent).toContain("СТАРТ");
    expect(document.documentElement.lang).toBe("ru");
  });
});
