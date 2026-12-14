// @vitest-environment happy-dom
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type UseMetronomeAudioReturn,
  useMetronomeAudio,
} from "./useMetronomeAudio";
import { mount } from "../ui/test-render";

class FakeParam {
  value = 0;
  setValueAtTime(value: number): this {
    this.value = value;
    return this;
  }
  linearRampToValueAtTime(value: number): this {
    this.value = value;
    return this;
  }
  exponentialRampToValueAtTime(value: number): this {
    this.value = value;
    return this;
  }
}

class FakeOscillator {
  type: OscillatorType = "sine";
  frequency = new FakeParam();
  onended: (() => void) | null = null;
  connect(): void {}
  disconnect(): void {}
  start(): void {}
  stop(): void {}
}

class FakeGain {
  gain = new FakeParam();
  connect(): void {}
  disconnect(): void {}
}

class FakeAudioContext {
  static resumeRejects = false;
  currentTime = 0;
  state: AudioContextState = "running";
  destination = {} as AudioDestinationNode;

  constructor() {
    if (FakeAudioContext.resumeRejects) this.state = "suspended";
  }

  createOscillator(): FakeOscillator {
    return new FakeOscillator();
  }
  createGain(): FakeGain {
    return new FakeGain();
  }
  resume(): Promise<void> {
    return FakeAudioContext.resumeRejects
      ? Promise.reject(new Error("audio blocked"))
      : Promise.resolve();
  }
  close(): Promise<void> {
    return Promise.resolve();
  }
}

interface WakeLockSentinelLike {
  release: ReturnType<typeof vi.fn>;
  addEventListener: (type: string, listener: () => void) => void;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function setVisibility(state: "visible" | "hidden"): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
}

function mountHook() {
  let api!: UseMetronomeAudioReturn;
  function Harness() {
    api = useMetronomeAudio({
      beatsPerBar: 4,
      beatAccents: ["strong", "normal", "normal", "normal"],
    });
    return null;
  }
  const mounted = mount(<Harness />);
  return { api: () => api, unmount: mounted.unmount };
}

describe("useMetronomeAudio hook", () => {
  beforeEach(() => {
    FakeAudioContext.resumeRejects = false;
    setVisibility("visible");
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("exposes a start error and returns to stopped when audio resume fails", async () => {
    FakeAudioContext.resumeRejects = true;
    const { api, unmount } = mountHook();

    await act(async () => {
      api().start();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(api().isPlaying).toBe(false);
    expect(api().startError).toBe(true);

    FakeAudioContext.resumeRejects = false;
    await act(async () => {
      api().start();
      await Promise.resolve();
    });
    expect(api().startError).toBe(false);
    expect(api().isPlaying).toBe(true);
    act(() => api().stop());
    unmount();
  });

  it("releases a wake lock that resolves after the tab became hidden", async () => {
    const pending = deferred<WakeLockSentinelLike>();
    const request = vi.fn(() => pending.promise);
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request },
    });
    const { api, unmount } = mountHook();

    await act(async () => {
      api().start();
      await Promise.resolve();
    });
    expect(request).toHaveBeenCalledWith("screen");

    setVisibility("hidden");
    const lock: WakeLockSentinelLike = { release: vi.fn(() => Promise.resolve()), addEventListener: vi.fn() };
    await act(async () => {
      pending.resolve(lock);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(lock.release).toHaveBeenCalledOnce();
    act(() => api().stop());
    unmount();
  });

  it("releases the wake lock when the tab is hidden and requests it on return", async () => {
    const locks: WakeLockSentinelLike[] = [];
    const request = vi.fn(() => {
      const lock: WakeLockSentinelLike = {
        release: vi.fn(() => Promise.resolve()),
        addEventListener: vi.fn(),
      };
      locks.push(lock);
      return Promise.resolve(lock);
    });
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request },
    });
    const { api, unmount } = mountHook();

    await act(async () => {
      api().start();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(request).toHaveBeenCalledTimes(1);

    setVisibility("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(locks[0]!.release).toHaveBeenCalledOnce();

    setVisibility("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(request).toHaveBeenCalledTimes(2);

    act(() => api().stop());
    unmount();
  });

  it("updates volume and mute state", () => {
    const { api, unmount } = mountHook();

    act(() => {
      api().setVolume(0.4);
      api().setMuted(true);
    });
    expect(api().volume).toBe(0.4);
    expect(api().muted).toBe(true);

    act(() => api().setVolume(5));
    expect(api().volume).toBe(1);
    unmount();
  });
});
