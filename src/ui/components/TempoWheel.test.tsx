// @vitest-environment happy-dom
import { act } from "preact/test-utils";
import { describe, expect, it, vi } from "vitest";
import { mount } from "../test-render";
import { TempoWheel } from "./TempoWheel";

describe("TempoWheel", () => {
  it("labels the BPM range endpoints", () => {
    const { container } = mount(
      <TempoWheel lang="en" bpm={120} isPlaying={false} pulseTick={0} onBpmChange={() => {}}>
        <span />
      </TempoWheel>,
    );

    expect(container.querySelector(".wheel-min-label")?.textContent).toBe("30");
    expect(container.querySelector(".wheel-max-label")?.textContent).toBe("250");
  });

  it.each([30, 120, 250])("keeps the open gap stationary at %s BPM", (bpm) => {
    const { container } = mount(
      <TempoWheel lang="en" bpm={bpm} isPlaying={false} pulseTick={0} onBpmChange={() => {}}>
        <span />
      </TempoWheel>,
    );
    const activeArc = container.querySelector(".wheel-progress")!;
    const dashArray = activeArc.getAttribute("stroke-dasharray")!.split(/\s+/).map(Number);
    const circumference = 2 * Math.PI * 122;

    expect(dashArray[1]).toBeGreaterThanOrEqual(circumference);
    expect(container.querySelectorAll(".wheel-tick")).toHaveLength(44);
    expect(container.querySelector(".wheel-tick--major")).not.toBeNull();
    expect(container.querySelector(".wheel-thumb")?.getAttribute("filter")).toBeNull();
    container.remove();
  });

  it("is keyboard-focusable and steps BPM with arrow keys", () => {
    const onBpmChange = vi.fn();
    const { container } = mount(
      <TempoWheel lang="en" bpm={120} isPlaying={false} pulseTick={0} onBpmChange={onBpmChange}>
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
      <TempoWheel lang="en" bpm={120} isPlaying={false} pulseTick={0} onBpmChange={onBpmChange}>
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

  it("translates the slider labels", () => {
    const { container } = mount(
      <TempoWheel lang="ru" bpm={120} isPlaying={false} pulseTick={0} onBpmChange={() => {}}>
        <span />
      </TempoWheel>,
    );
    const slider = container.querySelector('[role="slider"]')!;
    expect(slider.getAttribute("aria-label")).toBe("Темп BPM");
    expect(slider.getAttribute("aria-valuetext")).toBe("120 BPM");
  });

  it("ignores a non-primary pointer when starting a drag", () => {
    const onBpmChange = vi.fn();
    const { container } = mount(
      <TempoWheel lang="en" bpm={120} isPlaying={false} pulseTick={0} onBpmChange={onBpmChange}>
        <span />
      </TempoWheel>,
    );
    const slider = container.querySelector('[role="slider"]')! as SVGSVGElement;
    slider.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    slider.setPointerCapture = vi.fn();
    slider.hasPointerCapture = vi.fn(() => false);

    act(() => {
      const down = new Event("pointerdown", { bubbles: true });
      Object.assign(down, { button: 2, isPrimary: true, pointerId: 1, clientX: 250, clientY: 150 });
      slider.dispatchEvent(down);
      const move = new Event("pointermove", { bubbles: true });
      Object.assign(move, { button: 0, isPrimary: true, pointerId: 1, clientX: 150, clientY: 250 });
      slider.dispatchEvent(move);
    });

    expect(onBpmChange).not.toHaveBeenCalled();
  });
});
