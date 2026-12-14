// @vitest-environment happy-dom
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSessionTimer } from "./useSessionTimer";
import { mount } from "../test-render";

describe("useSessionTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function mountTimer(initial: { minutes: number; active: boolean; onExpire: () => void }) {
    let remaining = 0;
    function Harness(props: { minutes: number; active: boolean; onExpire: () => void }) {
      remaining = useSessionTimer(props);
      return null;
    }
    const mounted = mount(<Harness {...initial} />);
    return {
      remaining: () => remaining,
      rerender: (next: { minutes: number; active: boolean; onExpire: () => void }) => {
        act(() => {
          render(<Harness {...next} />, mounted.container);
        });
      },
      unmount: mounted.unmount,
    };
  }

  it("counts down while active and calls onExpire once", () => {
    const onExpire = vi.fn();
    const timer = mountTimer({ minutes: 1, active: true, onExpire });
    expect(timer.remaining()).toBe(60);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(timer.remaining()).toBe(50);

    act(() => {
      vi.advanceTimersByTime(50_000);
    });
    expect(timer.remaining()).toBe(0);
    expect(onExpire).toHaveBeenCalledOnce();

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("does not run when inactive or off and resets remaining time", () => {
    const onExpire = vi.fn();
    const timer = mountTimer({ minutes: 0, active: true, onExpire });
    act(() => {
      vi.advanceTimersByTime(120_000);
    });
    expect(timer.remaining()).toBe(0);
    expect(onExpire).not.toHaveBeenCalled();

    timer.rerender({ minutes: 2, active: false, onExpire });
    expect(timer.remaining()).toBe(120);
    act(() => {
      vi.advanceTimersByTime(120_000);
    });
    expect(onExpire).not.toHaveBeenCalled();

    timer.rerender({ minutes: 2, active: true, onExpire });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(timer.remaining()).toBe(90);
    timer.rerender({ minutes: 2, active: false, onExpire });
    expect(timer.remaining()).toBe(120);
  });

  it("restarts the deadline when the duration changes mid-session", () => {
    const onExpire = vi.fn();
    const timer = mountTimer({ minutes: 1, active: true, onExpire });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(timer.remaining()).toBe(30);

    timer.rerender({ minutes: 2, active: true, onExpire });
    expect(timer.remaining()).toBe(120);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(timer.remaining()).toBe(60);
    expect(onExpire).not.toHaveBeenCalled();
  });
});
