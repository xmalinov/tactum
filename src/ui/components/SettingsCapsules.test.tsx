// @vitest-environment happy-dom
import { act } from "preact/test-utils";
import { describe, expect, it, vi } from "vitest";
import { SettingsCapsules } from "./SettingsCapsules";
import { mount, click } from "../test-render";

const baseProps = {
  lang: "en" as const,
  signature: "4/4" as const,
  subdivision: 1 as const,
  soundType: "wood" as const,
  volume: 0.8,
  muted: false,
  timerMinutes: 0,
  timerRemainingSeconds: 0,
  isPlaying: false,
  onSelectSignature: () => {},
  onCycleSubdivision: () => {},
  onSelectSound: () => {},
  onVolumeChange: () => {},
  onToggleMuted: () => {},
  onTimerChange: () => {},
};

describe("SettingsCapsules", () => {
  it("shows the current meter, subdivision and timbre with values in accessible names", () => {
    const { container } = mount(<SettingsCapsules {...baseProps} />);

    const meter = container.querySelector('[aria-label="Time signature, 4/4"]')!;
    expect(meter.textContent).toContain("4/4");
    expect(container.querySelector('[aria-label="Note subdivision, ♩ 1/4"]')!.textContent).toContain(
      "1/4",
    );
    expect(container.querySelector('[aria-label="Sound timbre, Wood"]')!.textContent).toContain(
      "Wood",
    );
  });

  it("opens the meter menu, focuses the selected option and selects a signature", () => {
    const onSelectSignature = vi.fn();
    const { container } = mount(
      <SettingsCapsules {...baseProps} onSelectSignature={onSelectSignature} />,
    );

    const trigger = container.querySelector('[aria-label="Time signature, 4/4"]') as HTMLElement;
    click(trigger);
    const options = container.querySelectorAll('[role="menuitemradio"]');
    expect(options).toHaveLength(12);
    expect(options[5]!.textContent).toBe("8/4");
    expect(options[11]!.textContent).toBe("7/8 3+2+2");
    expect(document.activeElement).toBe(options[0]);
    expect(options[0]!.getAttribute("aria-checked")).toBe("true");

    click(options[1]!);
    expect(onSelectSignature).toHaveBeenCalledWith("3/4");
    expect(container.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("moves through the meter menu with arrows and closes on Escape", () => {
    const { container } = mount(<SettingsCapsules {...baseProps} />);
    const trigger = container.querySelector('[aria-label="Time signature, 4/4"]') as HTMLElement;
    click(trigger);

    act(() => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement?.textContent).toBe("3/4");

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(container.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    click(trigger);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    });
    expect(container.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("labels the sample timbre on the capsule", () => {
    const { container } = mount(<SettingsCapsules {...baseProps} soundType="sample" />);
    expect(container.querySelector('[aria-label="Sound timbre, Sample"]')!.textContent).toContain(
      "Sample",
    );
  });

  it("cycles subdivision", () => {
    const onCycleSubdivision = vi.fn();
    const { container } = mount(
      <SettingsCapsules {...baseProps} onCycleSubdivision={onCycleSubdivision} />,
    );

    click(container.querySelector('[aria-label^="Note subdivision"]')!);

    expect(onCycleSubdivision).toHaveBeenCalledOnce();
  });

  it("opens the tone dialog and changes timbre, volume and mute", () => {
    const onSelectSound = vi.fn();
    const onVolumeChange = vi.fn();
    const onToggleMuted = vi.fn();
    const { container } = mount(
      <SettingsCapsules
        {...baseProps}
        onSelectSound={onSelectSound}
        onVolumeChange={onVolumeChange}
        onToggleMuted={onToggleMuted}
      />,
    );

    click(container.querySelector('[aria-label="Sound timbre, Wood"]')!);
    const dialog = container.querySelector('[role="dialog"]')!;
    expect(dialog).not.toBeNull();
    expect(document.activeElement?.textContent).toBe("Wood");

    expect(dialog.querySelectorAll(".tone-option")).toHaveLength(4);
    click(dialog.querySelectorAll(".tone-option")[1]!);
    expect(onSelectSound).toHaveBeenCalledWith("pulse");
    click(dialog.querySelectorAll(".tone-option")[3]!);
    expect(onSelectSound).toHaveBeenCalledWith("sample");

    const slider = dialog.querySelector('input[type="range"]') as HTMLInputElement;
    expect(slider.value).toBe("80");
    act(() => {
      slider.value = "40";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onVolumeChange).toHaveBeenCalledWith(0.4);

    click(dialog.querySelector(".mute-btn")!);
    expect(onToggleMuted).toHaveBeenCalledOnce();
  });

  it("opens the practice timer dialog and changes the duration", () => {
    const onTimerChange = vi.fn();
    const { container } = mount(
      <SettingsCapsules {...baseProps} onTimerChange={onTimerChange} />,
    );

    const trigger = container.querySelector('[aria-label="Practice timer, Off"]') as HTMLElement;
    expect(trigger.textContent).toContain("Off");
    click(trigger);
    const dialog = container.querySelector('[role="dialog"]')!;
    expect(dialog).not.toBeNull();
    const slider = dialog.querySelector('input[type="range"]') as HTMLInputElement;
    expect(document.activeElement).toBe(slider);
    expect(slider.min).toBe("0");
    expect(slider.max).toBe("120");

    act(() => {
      slider.value = "30";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onTimerChange).toHaveBeenCalledWith(30);
  });

  it("shows minutes when armed and a countdown while playing", () => {
    const { container, unmount } = mount(
      <SettingsCapsules {...baseProps} timerMinutes={30} />,
    );
    expect(
      container.querySelector('[aria-label="Practice timer, 30 min"]')!.textContent,
    ).toContain("30 min");
    unmount();

    const playing = mount(
      <SettingsCapsules
        {...baseProps}
        timerMinutes={30}
        timerRemainingSeconds={125}
        isPlaying
      />,
    );
    expect(
      playing.container.querySelector('[aria-label="Practice timer, 2:05"]')!.textContent,
    ).toContain("2:05");
    expect(playing.container.querySelector(".setting-value--mono")?.textContent).toBe("2:05");
  });
});
