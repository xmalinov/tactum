// @vitest-environment happy-dom
import { act } from "preact/test-utils";
import { describe, expect, it, vi } from "vitest";
import { mount } from "../test-render";
import { TempoWheel } from "./TempoWheel";

describe("TempoWheel", () => {
  it("labels the BPM range endpoints", () => {
    const { container } = mount(
      <TempoWheel bpm={120} isPlaying={false} pulseTick={0} onBpmChange={() => {}}>
        <span />
      </TempoWheel>,
    );

    expect(container.querySelector(".wheel-min-label")?.textContent).toBe("30");
    expect(container.querySelector(".wheel-max-label")?.textContent).toBe("250");
  });

  it.each([30, 120, 250])("keeps the open gap stationary at %s BPM", (bpm) => {
    const { container } = mount(
      <TempoWheel bpm={bpm} isPlaying={false} pulseTick={0} onBpmChange={() => {}}>
        <span />
      </TempoWheel>,
    );
    const activeArc = container.querySelector('circle[stroke="#FF5500"]')!;
    const dashArray = activeArc.getAttribute("stroke-dasharray")!.split(/\s+/).map(Number);
    const circumference = 2 * Math.PI * 122;

    expect(dashArray[1]).toBeGreaterThanOrEqual(circumference);
    container.remove();
  });

  it("is keyboard-focusable and steps BPM with arrow keys", () => {
    const onBpmChange = vi.fn();
    const { container } = mount(
      <TempoWheel bpm={120} isPlaying={false} pulseTick={0} onBpmChange={onBpmChange}>
        <span />
      </TempoWheel>,
    );
    const slider = container.querySelector('[role="slider"]')!;

    expect((slider as SVGSVGElement).tabIndex).toBe(0);
    act(() => {
      slider.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
      );
    });

    expect(onBpmChange).toHaveBeenCalledWith(121);
  });

  it("supports Home and End as range boundaries", () => {
    const onBpmChange = vi.fn();
    const { container } = mount(
      <TempoWheel bpm={120} isPlaying={false} pulseTick={0} onBpmChange={onBpmChange}>
        <span />
      </TempoWheel>,
    );
    const slider = container.querySelector('[role="slider"]')!;

    act(() => {
      slider.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
      slider.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    });

    expect(onBpmChange).toHaveBeenNthCalledWith(1, 30);
    expect(onBpmChange).toHaveBeenNthCalledWith(2, 250);
  });
});
