// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { TopBar } from "./TopBar";
import { mount, click } from "../test-render";

describe("TopBar", () => {
  it("renders the brand and both toggles", () => {
    const { container } = mount(
      <TopBar
        wakeLockActive
        screenPulseEnabled={false}
        onToggleWakeLock={() => {}}
        onToggleScreenPulse={() => {}}
      />,
    );

    expect(container.textContent).toContain("TACTUM");
    const wakeLock = container.querySelector('[aria-label="Wake Lock"]')!;
    const pulse = container.querySelector('[aria-label="Screen Pulse"]')!;
    expect(wakeLock.getAttribute("aria-pressed")).toBe("true");
    expect(pulse.getAttribute("aria-pressed")).toBe("false");
  });

  it("calls the matching toggle", () => {
    const onToggleWakeLock = vi.fn();
    const onToggleScreenPulse = vi.fn();
    const { container } = mount(
      <TopBar
        wakeLockActive
        screenPulseEnabled
        onToggleWakeLock={onToggleWakeLock}
        onToggleScreenPulse={onToggleScreenPulse}
      />,
    );

    click(container.querySelector('[aria-label="Wake Lock"]')!);
    click(container.querySelector('[aria-label="Screen Pulse"]')!);

    expect(onToggleWakeLock).toHaveBeenCalledOnce();
    expect(onToggleScreenPulse).toHaveBeenCalledOnce();
  });
});
