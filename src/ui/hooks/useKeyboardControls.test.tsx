// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { mount, press } from "../test-render";
import { useKeyboardControls } from "./useKeyboardControls";

function Harness({ log }: { log: string[] }) {
  useKeyboardControls({
    onToggle: () => log.push("toggle"),
    onStep: (direction) => log.push(`step ${direction}`),
  });
  return <div />;
}

describe("useKeyboardControls", () => {
  it("toggles on Space pressed on the page", () => {
    const log: string[] = [];
    mount(<Harness log={log} />);

    press("Space");

    expect(log).toEqual(["toggle"]);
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
