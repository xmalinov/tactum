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
      <input type="range" />
      <button type="button">Other</button>
    </div>
  );
}

function dispatch(target: EventTarget, init: KeyboardEventInit): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
    );
  });
}

describe("useKeyboardControls", () => {
  it("toggles on Space pressed on the page", () => {
    const log: string[] = [];
    mount(<Harness log={log} />);

    press("Space");

    expect(log).toEqual(["toggle"]);
  });

  it("ignores Space auto-repeat and modifier keys", () => {
    const log: string[] = [];
    mount(<Harness log={log} />);

    dispatch(document.body, { code: "Space", repeat: true });
    dispatch(document.body, { code: "Space", altKey: true });
    dispatch(document.body, { code: "ArrowLeft", altKey: true });
    dispatch(document.body, { code: "ArrowRight", ctrlKey: true });

    expect(log).toEqual([]);
  });

  it("does not toggle Space on unrelated focused controls", () => {
    const log: string[] = [];
    const { container } = mount(<Harness log={log} />);

    dispatch(container.querySelector("button")!, { code: "Space" });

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

  it("leaves arrow keys inside form controls alone", () => {
    const log: string[] = [];
    const { container } = mount(<Harness log={log} />);

    dispatch(container.querySelector('input[type="range"]')!, { code: "ArrowRight" });

    expect(log).toEqual([]);
  });

  it("leaves arrow keys inside open menus and dialogs alone", () => {
    const log: string[] = [];
    const { container } = mount(
      <>
        <Harness log={log} />
        <div role="menu">
          <button type="button">Menu item</button>
        </div>
        <div role="dialog">
          <button type="button">Dialog action</button>
        </div>
      </>,
    );
    dispatch(container.querySelector('[role="menu"] button')!, { code: "ArrowDown" });
    dispatch(container.querySelector('[role="dialog"] button')!, { code: "ArrowRight" });

    expect(log).toEqual([]);
  });

  it("ignores other keys", () => {
    const log: string[] = [];
    mount(<Harness log={log} />);

    press("KeyA");

    expect(log).toEqual([]);
  });
});
