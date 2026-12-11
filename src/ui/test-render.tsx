import { act } from "preact/test-utils";
import { render } from "preact";
import type { ComponentChildren } from "preact";

export function mount(children: ComponentChildren): { container: HTMLDivElement; unmount: () => void } {
  const container = document.createElement("div");
  document.body.append(container);
  act(() => {
    render(children, container);
  });
  return {
    container,
    unmount: () => {
      act(() => {
        render(null, container);
      });
      container.remove();
    },
  };
}

export function fire(target: Element, type: string): void {
  act(() => {
    target.dispatchEvent(new Event(type, { bubbles: true }));
  });
}

export function click(target: Element): void {
  fire(target, "click");
}

export function press(code: string): void {
  act(() => {
    document.body.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
  });
}
