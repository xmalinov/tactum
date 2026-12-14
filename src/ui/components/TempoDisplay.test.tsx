// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TempoDisplay } from "./TempoDisplay";
import { fire, mount } from "../test-render";

describe("TempoDisplay", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the tempo marking, number and unit", () => {
    const { container } = mount(<TempoDisplay bpm={140} onStep={() => {}} />);

    expect(container.querySelector(".tempo-marking")!.textContent).toBe("ALLEGRO");
    expect(container.querySelector(".bpm-number")!.textContent).toBe("140");
    expect(container.querySelector(".bpm-unit")!.textContent).toBe("BPM");
  });

  it("steps once on press and repeats while held", () => {
    const onStep = vi.fn();
    const { container } = mount(<TempoDisplay bpm={120} onStep={onStep} />);
    const plus = container.querySelector('[aria-label="Increase BPM"]')!;

    fire(plus, "pointerdown");
    expect(onStep).toHaveBeenCalledWith(1);

    vi.advanceTimersByTime(320);
    expect(onStep).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(65);
    expect(onStep).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(130);
    expect(onStep).toHaveBeenCalledTimes(4);

    fire(plus, "pointerup");
    vi.advanceTimersByTime(1000);
    expect(onStep).toHaveBeenCalledTimes(4);
  });

  it("steps down", () => {
    const onStep = vi.fn();
    const { container } = mount(<TempoDisplay bpm={120} onStep={onStep} />);

    fire(container.querySelector('[aria-label="Decrease BPM"]')!, "pointerdown");

    expect(onStep).toHaveBeenCalledWith(-1);
  });

  it("supports keyboard activation of the BPM buttons", () => {
    const onStep = vi.fn();
    const { container } = mount(<TempoDisplay bpm={120} onStep={onStep} />);
    const plus = container.querySelector('[aria-label="Increase BPM"]')!;

    plus.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));

    expect(onStep).toHaveBeenCalledWith(1);
  });

  it("steps only once for a pointer click", () => {
    const onStep = vi.fn();
    const { container } = mount(<TempoDisplay bpm={120} onStep={onStep} />);
    const plus = container.querySelector('[aria-label="Increase BPM"]')!;

    plus.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    plus.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

    expect(onStep).toHaveBeenCalledTimes(1);
    plus.dispatchEvent(new Event("pointerup", { bubbles: true }));
  });
});
