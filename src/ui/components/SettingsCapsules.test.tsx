// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { SettingsCapsules } from "./SettingsCapsules";
import { mount, click } from "../test-render";

const baseProps = {
  signature: "4/4" as const,
  subdivision: 1 as const,
  soundType: "wood" as const,
  menuOpen: false,
  onToggleMenu: () => {},
  onSelectSignature: () => {},
  onCycleSubdivision: () => {},
  onCycleSound: () => {},
};

describe("SettingsCapsules", () => {
  it("shows the current meter, subdivision and timbre", () => {
    const { container } = mount(<SettingsCapsules {...baseProps} />);

    expect(container.querySelector('[aria-label="Time signature"]')!.textContent).toContain("4/4");
    expect(container.querySelector('[aria-label="Note subdivision"]')!.textContent).toContain("1/4");
    expect(container.querySelector('[aria-label="Sound timbre"]')!.textContent).toContain("Wood");
  });

  it("opens the meter list and selects a signature", () => {
    const onSelectSignature = vi.fn();
    const { container } = mount(
      <SettingsCapsules {...baseProps} menuOpen onSelectSignature={onSelectSignature} />,
    );

    const options = container.querySelectorAll(".popover-option");
    expect(options).toHaveLength(5);

    click(options[1]!);

    expect(onSelectSignature).toHaveBeenCalledWith("3/4");
  });

  it("cycles subdivision and timbre", () => {
    const onCycleSubdivision = vi.fn();
    const onCycleSound = vi.fn();
    const { container } = mount(
      <SettingsCapsules
        {...baseProps}
        onCycleSubdivision={onCycleSubdivision}
        onCycleSound={onCycleSound}
      />,
    );

    click(container.querySelector('[aria-label="Note subdivision"]')!);
    click(container.querySelector('[aria-label="Sound timbre"]')!);

    expect(onCycleSubdivision).toHaveBeenCalledOnce();
    expect(onCycleSound).toHaveBeenCalledOnce();
  });
});
