// @vitest-environment happy-dom
import { act } from "preact/test-utils";
import { describe, expect, it } from "vitest";
import { mount, press } from "../test-render";
import { useKeyboardControls } from "./useKeyboardControls";

function Harness({ log }: { log: string[] }) {
  useKeyboardControls({
    onToggle: () => log.push("toggle"),
    onStep: (direction) => log.push(`step ${direction}`),
  });
  return (
    <div>
      <svg role="slider" tabindex={0} />
    </div>
  );
}

describe("useKeyboardControls", () => {
  it("toggles on Space pressed on the page", () => {
    const log: string[] = [];
    mount(<Harness log={log} />);

    press("Space");

    expect(log).toEqual(["toggle"]);
  });

  it("does not toggle Space on unrelated focused controls", () => {
    const log: string[] = [];
    const { container } = mount(
      <>
        <Harness log={log} />
        <button type="button">Other</button>
      </>,
    );

    act(() => {
      container.querySelector("button")!.dispatchEvent(
        new KeyboardEvent("keydown", { code: "Space", bubbles: true, cancelable: true }),
      );
    });

    expect(log).toEqual([]);
  });

  it("steps BPM with arrows", () => {
    const log: string[] = [];
    mount(<Harness log={log} />);

    press("ArrowUp");
    press("ArrowRight");
    press("ArrowDown");
    press("ArrowLeft");

    expect(log).toEqual(["step 1", "step 1", "step -1", "step -1"]);
  });

  it("ignores other keys", () => {
    const log: string[] = [];
    mount(<Harness log={log} />);

    press("KeyA");

    expect(log).toEqual([]);
  });
});
