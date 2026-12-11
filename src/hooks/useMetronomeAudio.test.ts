import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type BeatAccent,
  type SchedulerSettings,
  ClickScheduler,
  clampBpm,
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
  readonly gains: FakeGain[] = [];

  createOscillator(): FakeOscillator {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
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

function createHarness(overrides: Partial<SchedulerSettings> = {}) {
  const context = new FakeAudioContext();
  const settings: SchedulerSettings = {
    bpm: 120,
    beatsPerBar: 4,
    beatAccents: ["strong", "normal", "normal", "normal"],
    subdivision: 1,
    soundType: "wood",
    ...overrides,
  };
  const beats: BeatEvent[] = [];
  const scheduler = new ClickScheduler(
    () => settings,
    (beat, accent, isStrong) => beats.push({ beat, accent, isStrong }),
    () => context as unknown as AudioContext,
  );
  return { context, settings, beats, scheduler };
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

  it("emits beat events with accent information", async () => {
    const { context, beats, scheduler } = createHarness();
    await scheduler.start();

    for (let i = 0; i < 120; i++) advance(context, 25);

    expect(beats.length).toBeGreaterThanOrEqual(3);
    expect(beats[0]).toEqual({ beat: 0, accent: "strong", isStrong: true });
    expect(beats[1]).toEqual({ beat: 1, accent: "normal", isStrong: false });
    scheduler.stop();
  });
});
