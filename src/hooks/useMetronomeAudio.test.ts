import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clampBpm } from "../audio/timing";
import {
  type BeatAccent,
  type SchedulerSettings,
  ClickScheduler,
  HIDDEN_LOOKAHEAD_SECONDS,
  LOOKAHEAD_SECONDS,
} from "./useMetronomeAudio";

describe("clampBpm", () => {
  it("clamps BPM between 30 and 250 and rounds to integer", () => {
    expect(clampBpm(10)).toBe(30);
    expect(clampBpm(30)).toBe(30);
    expect(clampBpm(120.4)).toBe(120);
    expect(clampBpm(250)).toBe(250);
    expect(clampBpm(320)).toBe(250);
  });
});

class FakeAudioParam {
  value = 0;
  peak = 0;

  setValueAtTime(value: number): this {
    this.value = value;
    return this;
  }

  linearRampToValueAtTime(value: number): this {
    this.value = value;
    this.peak = value;
    return this;
  }

  exponentialRampToValueAtTime(value: number): this {
    this.value = value;
    return this;
  }
}

class FakeOscillator {
  type: OscillatorType = "sine";
  frequency = new FakeAudioParam();
  onended: (() => void) | null = null;
  started: number | null = null;
  stopped: number | null = null;

  connect(): void {}
  disconnect(): void {}

  start(time = 0): void {
    this.started = time;
  }

  stop(time = 0): void {
    this.stopped = time;
  }
}

class FakeBufferSource {
  buffer: AudioBuffer | null = null;
  onended: (() => void) | null = null;
  started: number | null = null;
  stopped: number | null = null;

  connect(): void {}
  disconnect(): void {}

  start(time = 0): void {
    this.started = time;
  }

  stop(time = 0): void {
    this.stopped = time;
  }
}

class FakeGain {
  gain = new FakeAudioParam();

  connect(): void {}
  disconnect(): void {}
}

class FakeAudioContext {
  currentTime = 0;
  state: AudioContextState = "running";
  readonly destination = {} as AudioDestinationNode;
  readonly oscillators: FakeOscillator[] = [];
  readonly bufferSources: FakeBufferSource[] = [];
  readonly gains: FakeGain[] = [];

  createOscillator(): FakeOscillator {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }

  createBufferSource(): FakeBufferSource {
    const source = new FakeBufferSource();
    this.bufferSources.push(source);
    return source;
  }

  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }

  resume(): Promise<void> {
    return Promise.resolve();
  }

  close(): Promise<void> {
    return Promise.resolve();
  }
}

class DeferredAudioContext extends FakeAudioContext {
  private readonly pending: (() => void)[] = [];

  override resume(): Promise<void> {
    return new Promise((resolve) => this.pending.push(resolve));
  }

  resolveResumes(): void {
    for (const resolve of this.pending.splice(0)) resolve();
  }
}

interface BeatEvent {
  beat: number;
  accent: BeatAccent;
  isStrong: boolean;
}

interface SampleBuffers {
  accent: AudioBuffer;
  normal: AudioBuffer;
}

type BufferLoader = (context: AudioContext) => Promise<SampleBuffers>;

function createBuffers(): SampleBuffers {
  return {
    accent: { name: "accent" } as unknown as AudioBuffer,
    normal: { name: "normal" } as unknown as AudioBuffer,
  };
}

function createHarness(overrides: Partial<SchedulerSettings> = {}, loadBuffers?: BufferLoader) {
  const context = new FakeAudioContext();
  const settings: SchedulerSettings = {
    bpm: 120,
    beatsPerBar: 4,
    beatAccents: ["strong", "normal", "normal", "normal"],
    subdivision: 1,
    soundType: "wood",
    volume: 1,
    muted: false,
    ...overrides,
  };
  const beats: BeatEvent[] = [];
  const scheduler = new ClickScheduler(
    () => settings,
    (beat, accent, isStrong) => beats.push({ beat, accent, isStrong }),
    () => context as unknown as AudioContext,
    loadBuffers,
  );
  return { context, settings, beats, scheduler };
}

function deferredLoader() {
  let resolve!: (buffers: SampleBuffers) => void;
  let reject!: (error: Error) => void;
  const loader = vi.fn(
    () =>
      new Promise<SampleBuffers>((res, rej) => {
        resolve = res;
        reject = rej;
      }),
  );
  return { loader, resolve: (buffers: SampleBuffers) => resolve(buffers), reject: (error: Error) => reject(error) };
}

function advance(context: FakeAudioContext, ms: number): void {
  context.currentTime += ms / 1000;
  vi.advanceTimersByTime(ms);
}

function clickTimes(context: FakeAudioContext): number[] {
  // Wood renders two partials at the same time; collapse them into one click.
  return [...new Set(context.oscillators.map((oscillator) => oscillator.started ?? -1))];
}

describe("ClickScheduler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("schedules clicks on the audio clock with a steady beat interval", async () => {
    const { context, scheduler } = createHarness();
    await scheduler.start();

    expect(clickTimes(context)).toEqual([0.05]);

    for (let i = 0; i < 200; i++) advance(context, 25);

    const times = clickTimes(context);
    expect(times.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < times.length; i++) {
      expect(times[i]! - times[i - 1]!).toBeCloseTo(0.5, 9);
    }
    scheduler.stop();
  });

  it("applies a new BPM from the next beat without drift", async () => {
    const { context, settings, scheduler } = createHarness();
    await scheduler.start();

    for (let i = 0; i < 40; i++) advance(context, 25);
    settings.bpm = 60;
    for (let i = 0; i < 120; i++) advance(context, 25);

    const times = clickTimes(context);
    const gaps = times.slice(1).map((time, index) => time - times[index]!);
    const steadyFrom = gaps.findIndex((gap) => Math.abs(gap - 1) < 1e-9);
    expect(steadyFrom).toBeGreaterThanOrEqual(0);
    expect(gaps.slice(steadyFrom).length).toBeGreaterThanOrEqual(2);
    for (const gap of gaps.slice(steadyFrom)) {
      expect(gap).toBeCloseTo(1, 9);
    }
    scheduler.stop();
  });

  it("inserts quieter subdivision clicks between beats", async () => {
    const { context, scheduler } = createHarness({ bpm: 60, subdivision: 3, soundType: "pulse" });
    await scheduler.start();

    for (let i = 0; i < 80; i++) advance(context, 25);

    const times = clickTimes(context);
    expect(times[0]).toBeCloseTo(0.05, 9);
    expect(times[1]! - times[0]!).toBeCloseTo(1 / 3, 9);
    expect(times[2]! - times[1]!).toBeCloseTo(1 / 3, 9);
    expect(times[3]! - times[2]!).toBeCloseTo(1 / 3, 9);

    const beatPeak = context.gains[0]!.gain.peak;
    const subPeak = context.gains[1]!.gain.peak;
    expect(subPeak).toBeLessThan(beatPeak);
    scheduler.stop();
  });

  it("keeps strong accent louder than a normal beat", async () => {
    const { context, scheduler } = createHarness({ soundType: "pulse" });
    await scheduler.start();

    for (let i = 0; i < 40; i++) advance(context, 25);

    const accentPeak = context.gains[0]!.gain.peak;
    const normalPeak = context.gains[1]!.gain.peak;
    expect(accentPeak).toBeGreaterThan(normalPeak);
    scheduler.stop();
  });

  it("applies volume to the next clicks and keeps mute silent", async () => {
    const { context, settings, scheduler } = createHarness({ soundType: "pulse" });
    await scheduler.start();
    expect(context.gains[0]!.gain.peak).toBeCloseTo(0.5, 9);

    settings.volume = 0.5;
    settings.muted = true;
    const before = context.oscillators.length;
    for (let i = 0; i < 80; i++) advance(context, 25);
    expect(context.oscillators.length).toBe(before);

    settings.muted = false;
    for (let i = 0; i < 40; i++) advance(context, 25);
    const latestPeak = context.gains[context.gains.length - 1]!.gain.peak;
    expect(latestPeak).toBeCloseTo(0.175, 9);
    scheduler.stop();
  });

  it("does not play subdivisions of a muted beat", async () => {
    const { context, scheduler } = createHarness({
      bpm: 60,
      subdivision: 2,
      beatAccents: ["mute", "normal"],
      soundType: "pulse",
    });
    await scheduler.start();

    for (let i = 0; i < 20; i++) advance(context, 25);

    expect(context.oscillators).toHaveLength(0);
    scheduler.stop();
  });

  it("stops scheduling and cancels pending nodes", async () => {
    const { context, scheduler } = createHarness();
    await scheduler.start();

    for (let i = 0; i < 20; i++) advance(context, 25);
    const scheduled = clickTimes(context).length;
    scheduler.stop();

    for (let i = 0; i < 80; i++) advance(context, 25);

    expect(scheduler.isRunning).toBe(false);
    expect(clickTimes(context).length).toBe(scheduled);
    expect(context.oscillators.every((oscillator) => oscillator.stopped !== null)).toBe(true);
  });

  it("does not double-schedule when stop and start race during resume", async () => {
    const context = new DeferredAudioContext();
    context.state = "suspended";
    const settings: SchedulerSettings = {
      bpm: 120,
      beatsPerBar: 4,
      beatAccents: ["strong", "normal", "normal", "normal"],
      subdivision: 1,
      soundType: "pulse",
      volume: 1,
      muted: false,
    };
    const scheduler = new ClickScheduler(
      () => settings,
      () => {},
      () => context as unknown as AudioContext,
    );

    const first = scheduler.start();
    scheduler.stop();
    const second = scheduler.start();
    context.resolveResumes();
    await Promise.all([first, second]);

    expect(context.oscillators).toHaveLength(1);
    scheduler.stop();
  });

  it("stays silent when stopped while resume is pending", async () => {
    const context = new DeferredAudioContext();
    context.state = "suspended";
    const settings: SchedulerSettings = {
      bpm: 120,
      beatsPerBar: 4,
      beatAccents: ["strong", "normal", "normal", "normal"],
      subdivision: 1,
      soundType: "pulse",
      volume: 1,
      muted: false,
    };
    const scheduler = new ClickScheduler(
      () => settings,
      () => {},
      () => context as unknown as AudioContext,
    );

    const pending = scheduler.start();
    scheduler.stop();
    context.resolveResumes();
    await pending;
    vi.advanceTimersByTime(500);

    expect(context.oscillators).toHaveLength(0);
    expect(scheduler.isRunning).toBe(false);
  });

  it("snaps to now after a throttled background gap instead of replaying misses", async () => {
    const { context, scheduler } = createHarness();
    await scheduler.start();

    context.currentTime += 5;
    vi.advanceTimersByTime(25);

    const times = clickTimes(context);
    expect(times[times.length - 1]).toBeGreaterThanOrEqual(5);
    expect(times.filter((time) => time < 5)).toEqual([0.05]);
    scheduler.stop();
  });

  it("does not fire a burst when the main thread stalls past the lookahead", async () => {
    const { context, scheduler } = createHarness({
      bpm: 250,
      subdivision: 4,
      soundType: "pulse",
    });
    await scheduler.start();

    for (let i = 0; i < 8; i++) advance(context, 25);
    const before = context.oscillators.length;

    // Main thread froze for 400 ms: the next tick sees several beats in the past.
    context.currentTime += 0.4;
    vi.advanceTimersByTime(25);

    expect(context.oscillators.length - before).toBe(4);
    scheduler.stop();
  });

  it("keeps scheduling through a hidden-tab timer gap when lookahead is extended", async () => {
    const { context, scheduler } = createHarness({
      bpm: 120,
      subdivision: 1,
      soundType: "pulse",
    });
    await scheduler.start();
    advance(context, 25);
    expect(clickTimes(context)).toHaveLength(1);

    // Visibility change extends the buffer immediately, before the timer throttles.
    scheduler.setLookahead(HIDDEN_LOOKAHEAD_SECONDS);
    expect(clickTimes(context).length).toBeGreaterThanOrEqual(3);

    // A one-second gap between timer ticks must still contain scheduled clicks.
    context.currentTime += 1;
    vi.advanceTimersByTime(25);
    expect(clickTimes(context).length).toBeGreaterThanOrEqual(4);

    scheduler.setLookahead(LOOKAHEAD_SECONDS);
    scheduler.stop();
  });

  it("resets the bar and cancels pending clicks when the meter changes", async () => {
    const { context, settings, beats, scheduler } = createHarness({
      bpm: 60,
      soundType: "pulse",
    });
    await scheduler.start();
    for (let i = 0; i < 4; i++) {
      advance(context, 25);
      scheduler.poll();
    }
    expect(beats).toEqual([{ beat: 0, accent: "strong", isStrong: true }]);

    settings.beatsPerBar = 3;
    settings.beatAccents = ["strong", "normal", "normal"];
    advance(context, 25);

    for (let i = 0; i < 80; i++) {
      advance(context, 25);
      scheduler.poll();
    }

    expect(beats[1]).toEqual({ beat: 0, accent: "strong", isStrong: true });
    expect(beats.every((beat) => beat.beat < 3)).toBe(true);
    scheduler.stop();
  });

  it("resets the bar and applies the new grid when the subdivision changes", async () => {
    const { context, settings, beats, scheduler } = createHarness({
      bpm: 60,
      soundType: "pulse",
    });
    await scheduler.start();
    for (let i = 0; i < 4; i++) {
      advance(context, 25);
      scheduler.poll();
    }

    settings.subdivision = 2;
    advance(context, 25);
    for (let i = 0; i < 80; i++) {
      advance(context, 25);
      scheduler.poll();
    }

    expect(beats[1]).toEqual({ beat: 0, accent: "strong", isStrong: true });
    const times = clickTimes(context);
    const newBarStart = times.find((time) => time > 1);
    expect(newBarStart).toBeCloseTo(1.05, 9);
    const nextClick = times.find((time) => time > newBarStart! + 0.01);
    expect(nextClick).toBeCloseTo(1.55, 9);
    scheduler.stop();
  });

  it("cancels a scheduled future beat and starts the new bar in its place", async () => {
    const { context, settings, beats, scheduler } = createHarness({
      bpm: 60,
      soundType: "pulse",
    });
    await scheduler.start();
    for (let i = 0; i < 40; i++) {
      advance(context, 25);
      scheduler.poll();
    }
    // At 1.0 s the next beat at 1.05 s is already inside the lookahead window.
    const before = context.oscillators.length;
    expect(context.oscillators[before - 1]!.started).toBeCloseTo(1.05, 9);

    settings.beatsPerBar = 3;
    settings.beatAccents = ["strong", "normal", "normal"];
    advance(context, 25);
    expect(context.oscillators[before - 1]!.stopped).toBe(0);

    for (let i = 0; i < 80; i++) {
      advance(context, 25);
      scheduler.poll();
    }

    expect(beats[0]).toEqual({ beat: 0, accent: "strong", isStrong: true });
    expect(beats[1]).toEqual({ beat: 0, accent: "strong", isStrong: true });
    scheduler.stop();
  });

  it("plays accent, beat and subdivision samples with level gains", async () => {
    const buffers = createBuffers();
    const { context, scheduler } = createHarness(
      {
        bpm: 60,
        subdivision: 2,
        soundType: "sample",
        volume: 0.5,
      },
      () => Promise.resolve(buffers),
    );
    await scheduler.start();
    expect(context.bufferSources).toHaveLength(2);
    expect(context.oscillators).toHaveLength(0);

    const [accent, sub] = context.bufferSources;
    expect(accent!.buffer).toBe(buffers.accent);
    expect(accent!.started).toBeCloseTo(0.05, 9);
    expect(context.gains[0]!.gain.value).toBeCloseTo(0.5, 9);
    expect(sub!.buffer).toBe(buffers.normal);
    expect(sub!.started).toBeCloseTo(0.55, 9);
    expect(context.gains[1]!.gain.value).toBeCloseTo(0.175, 9);

    for (let i = 0; i < 40; i++) advance(context, 25);
    const beat = context.bufferSources[2]!;
    expect(beat.buffer).toBe(buffers.normal);
    expect(beat.started).toBeCloseTo(1.05, 9);
    expect(context.gains[2]!.gain.value).toBeCloseTo(0.35, 9);
    scheduler.stop();
  });

  it("decodes samples once per context across restarts", async () => {
    const buffers = createBuffers();
    const loader = vi.fn(() => Promise.resolve(buffers));
    const { context, scheduler } = createHarness({ soundType: "sample" }, loader);
    await scheduler.start();
    scheduler.stop();
    await scheduler.start();
    expect(loader).toHaveBeenCalledOnce();
    expect(context.bufferSources.length).toBeGreaterThan(0);
    scheduler.stop();
  });

  it("waits for sample loading before scheduling the first beat", async () => {
    const { loader, resolve } = deferredLoader();
    const { context, scheduler } = createHarness({ soundType: "sample" }, loader);
    const started = scheduler.start();
    await Promise.resolve();
    expect(context.bufferSources).toHaveLength(0);
    expect(context.oscillators).toHaveLength(0);

    resolve(createBuffers());
    await started;
    expect(context.bufferSources).toHaveLength(1);
    expect(context.bufferSources[0]!.started).toBeCloseTo(0.05, 9);
    scheduler.stop();
  });

  it("falls back to the wood synth when sample loading fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const loader = vi.fn(() => Promise.reject(new Error("network")));
    const { context, scheduler } = createHarness({ soundType: "sample" }, loader);
    await scheduler.start();
    expect(context.bufferSources).toHaveLength(0);
    expect(context.oscillators.length).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalled();
    scheduler.stop();
    warn.mockRestore();
  });

  it("falls back to wood while samples load after switching timbre mid-play", async () => {
    const { loader, resolve } = deferredLoader();
    const { context, settings, scheduler } = createHarness({ bpm: 240, soundType: "wood" }, loader);
    await scheduler.start();
    settings.soundType = "sample";
    for (let i = 0; i < 12; i++) advance(context, 25);
    expect(context.bufferSources).toHaveLength(0);
    expect(context.oscillators.length).toBeGreaterThan(0);

    resolve(createBuffers());
    await Promise.resolve();
    for (let i = 0; i < 24; i++) advance(context, 25);
    expect(context.bufferSources.length).toBeGreaterThan(0);
    scheduler.stop();
  });

  it("keeps wood without retry storm when mid-play sample loading fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let reject!: (error: Error) => void;
    const loader = vi.fn(
      () =>
        new Promise<SampleBuffers>((_, rej) => {
          reject = rej;
        }),
    );
    const { context, settings, scheduler } = createHarness(
      { bpm: 240, soundType: "wood" },
      loader,
    );
    await scheduler.start();
    settings.soundType = "sample";
    advance(context, 25);
    reject(new Error("network"));
    await Promise.resolve();
    for (let i = 0; i < 24; i++) advance(context, 25);

    expect(context.bufferSources).toHaveLength(0);
    expect(context.oscillators.length).toBeGreaterThan(0);
    expect(loader).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    scheduler.stop();
    warn.mockRestore();
  });

  it("fades sounding samples and stops future ones on stop", async () => {
    const { context, scheduler } = createHarness(
      { bpm: 60, soundType: "sample" },
      () => Promise.resolve(createBuffers()),
    );
    await scheduler.start();
    for (let i = 0; i < 40; i++) advance(context, 25);
    expect(context.bufferSources).toHaveLength(2);

    scheduler.stop();
    expect(context.bufferSources[0]!.stopped).toBeCloseTo(1.005, 9);
    expect(context.gains[0]!.gain.value).toBe(0);
    expect(context.bufferSources[1]!.stopped).toBe(0);
  });

  it("does not schedule clicks when stopped during sample loading", async () => {
    const { loader, resolve } = deferredLoader();
    const { context, scheduler } = createHarness({ soundType: "sample" }, loader);
    const started = scheduler.start();
    scheduler.stop();
    resolve(createBuffers());
    await started;
    expect(context.bufferSources).toHaveLength(0);
    expect(context.oscillators).toHaveLength(0);
  });

  it("emits beat events with accent information", async () => {
    const { context, beats, scheduler } = createHarness();
    await scheduler.start();

    for (let i = 0; i < 120; i++) {
      advance(context, 25);
      scheduler.poll();
    }

    expect(beats.length).toBeGreaterThanOrEqual(3);
    expect(beats[0]).toEqual({ beat: 0, accent: "strong", isStrong: true });
    expect(beats[1]).toEqual({ beat: 1, accent: "normal", isStrong: false });
    scheduler.stop();
  });

  it("drops stale beats after a stall and emits only the latest due beat", async () => {
    const { context, beats, settings, scheduler } = createHarness({ bpm: 250 });
    settings.subdivision = 1;
    await scheduler.start();

    // Let several beats accumulate as due without polling.
    context.currentTime += 1;
    vi.advanceTimersByTime(25);
    scheduler.poll();

    expect(beats).toHaveLength(1);
    expect(beats[0]!.beat).toBe(4 % 4);
    scheduler.stop();
  });

  it("holds long-term tempo accuracy within ±0.01% over three minutes at 180 bpm", async () => {
    const { context, scheduler } = createHarness({ bpm: 180, soundType: "pulse" });
    await scheduler.start();

    const threeMinutesMs = 180_000;
    for (let elapsed = 0; elapsed < threeMinutesMs; elapsed += 25) {
      advance(context, 25);
    }
    const times = clickTimes(context);
    const expectedBeats = Math.floor(threeMinutesMs / 1000 / (60 / 180));
    expect(times.length).toBeGreaterThanOrEqual(expectedBeats);
    const interval = 60 / 180;
    for (let index = 0; index < times.length; index++) {
      const ideal = 0.05 + index * interval;
      const driftSeconds = Math.abs(times[index]! - ideal);
      expect(driftSeconds).toBeLessThan(0.018);
      expect(times[index]).toBe(ideal);
    }
    scheduler.stop();
  });

  it("plays a three-beep end signal on the audio clock", async () => {
    const { context, scheduler } = createHarness();
    await scheduler.start();
    advance(context, 25);
    const before = context.oscillators.length;

    scheduler.playEndSignal();
    const signal = context.oscillators.slice(before);
    expect(signal).toHaveLength(3);
    const times = signal.map((oscillator) => oscillator.started!);
    expect(times[0]).toBeCloseTo(context.currentTime + 0.01, 9);
    expect(times[1]! - times[0]!).toBeCloseTo(0.18, 9);
    expect(times[2]! - times[1]!).toBeCloseTo(0.18, 9);
    expect(signal.every((oscillator) => oscillator.stopped !== null)).toBe(true);
    scheduler.stop();
  });
});
