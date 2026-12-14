// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { Transport } from "./Transport";
import { mount, click } from "../test-render";

describe("Transport", () => {
  it("shows START while stopped and STOP while playing", () => {
    const stopped = mount(
      <Transport
        lang="en"
        isPlaying={false}
        tapRippleKey={0}
        pulseTick={0}
        onTap={() => {}}
        onToggle={() => {}}
      />,
    );
    expect(stopped.container.querySelector('[aria-label="Start metronome"]')).not.toBeNull();
    stopped.unmount();

    const playing = mount(
      <Transport
        lang="en"
        isPlaying
        tapRippleKey={0}
        pulseTick={0}
        onTap={() => {}}
        onToggle={() => {}}
      />,
    );
    expect(playing.container.querySelector('[aria-label="Stop metronome"]')).not.toBeNull();
  });

  it("calls tap and toggle", () => {
    const onTap = vi.fn();
    const onToggle = vi.fn();
    const { container } = mount(
      <Transport
        lang="en"
        isPlaying={false}
        tapRippleKey={0}
        pulseTick={0}
        onTap={onTap}
        onToggle={onToggle}
      />,
    );

    click(container.querySelector('[aria-label="Tap tempo"]')!);
    click(container.querySelector('[aria-label="Start metronome"]')!);

    expect(onTap).toHaveBeenCalledOnce();
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("shows the tap ripple after a tap", () => {
    const { container } = mount(
      <Transport
        lang="en"
        isPlaying={false}
        tapRippleKey={3}
        pulseTick={0}
        onTap={() => {}}
        onToggle={() => {}}
      />,
    );

    expect(container.querySelector(".tap-ripple")).not.toBeNull();
  });

  it("renders a beat pulse while playing and translates labels", () => {
    const { container } = mount(
      <Transport
        lang="ru"
        isPlaying
        tapRippleKey={0}
        pulseTick={4}
        onTap={() => {}}
        onToggle={() => {}}
      />,
    );

    expect(container.querySelector(".play-btn-pulse")).not.toBeNull();
    expect(container.querySelector('[aria-label="Остановить метроном"]')).not.toBeNull();
    expect(container.textContent).toContain("СТОП");
  });
});
