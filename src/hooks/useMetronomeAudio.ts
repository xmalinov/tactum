import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import {
  beatIntervalSeconds,
  clampBpm,
  subdivisionStepSeconds,
} from "../audio/timing";

export type SoundType = "wood" | "pulse" | "click" | "sample";
export type Subdivision = 1 | 2 | 3 | 4;
export type BeatAccent = "strong" | "normal" | "mute";

export interface UseMetronomeAudioOptions {
  initialBpm?: number;
  initialSubdivision?: Subdivision;
  initialSoundType?: SoundType;
  initialVolume?: number;
  initialMuted?: boolean;
  beatsPerBar: number;
  beatAccents: BeatAccent[];
  wakeLockEnabled?: boolean;
  onBeat?: (beatIndex: number, isStrong: boolean, accent: BeatAccent) => void;
}

export interface UseMetronomeAudioReturn {
  isPlaying: boolean;
  bpm: number;
  subdivision: Subdivision;
  soundType: SoundType;
  volume: number;
  muted: boolean;
  currentBeat: number;
  pulseTick: number;
  startError: boolean;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  setBpm: (nextBpm: number | ((prev: number) => number)) => void;
  setSubdivision: (nextSub: Subdivision) => void;
  setSoundType: (nextSound: SoundType) => void;
  setVolume: (nextVolume: number) => void;
  setMuted: (nextMuted: boolean) => void;
  playEndSignal: () => void;
}

export const LOOKAHEAD_SECONDS = 0.1;
export const HIDDEN_LOOKAHEAD_SECONDS = 1.5;
export const SCHEDULER_INTERVAL_MS = 25;
const START_DELAY_SECONDS = 0.05;

export interface SchedulerSettings {
  bpm: number;
  beatsPerBar: number;
  beatAccents: BeatAccent[];
  subdivision: Subdivision;
  soundType: SoundType;
  volume: number;
  muted: boolean;
}

type ClickLevel = "accent" | "beat" | "sub";

interface TimbrePartial {
  ratio: number;
  amp: number;
  wave: OscillatorType;
}

interface Timbre {
  frequency: number;
  decay: number;
  gain: number;
  partials: TimbrePartial[];
}

interface ScheduledClick {
  time: number;
  source: AudioScheduledSourceNode;
  envelope: GainNode;
}

interface SampleBuffers {
  accent: AudioBuffer;
  normal: AudioBuffer;
}

type BufferLoader = (context: AudioContext) => Promise<SampleBuffers>;

const SAMPLE_URLS = {
  accent: "audio/PrimaryClick.wav",
  normal: "audio/SecondaryClick.wav",
} as const;

async function decodeSample(context: AudioContext, path: string): Promise<AudioBuffer> {
  const url = `${import.meta.env.BASE_URL}${path}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Sample request failed: ${url}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

function loadSampleBuffers(context: AudioContext): Promise<SampleBuffers> {
  return Promise.all([
    decodeSample(context, SAMPLE_URLS.accent),
    decodeSample(context, SAMPLE_URLS.normal),
  ]).then(([accent, normal]) => ({ accent, normal }));
}

interface PendingBeat {
  time: number;
  beat: number;
  accent: BeatAccent;
}

type SynthSoundType = Exclude<SoundType, "sample">;

const TIMBRES: Record<SynthSoundType, Timbre> = {
  wood: {
    frequency: 950,
    decay: 0.07,
    gain: 0.55,
    partials: [
      { ratio: 1, amp: 1, wave: "triangle" },
      { ratio: 2.76, amp: 0.25, wave: "sine" },
    ],
  },
  pulse: {
    frequency: 620,
    decay: 0.11,
    gain: 0.5,
    partials: [{ ratio: 1, amp: 1, wave: "sine" }],
  },
  click: {
    frequency: 1800,
    decay: 0.03,
    gain: 0.28,
    partials: [{ ratio: 1, amp: 1, wave: "square" }],
  },
};

/**
 * Lookahead scheduler on the AudioContext clock. Timers only wake it up,
 * click times come from currentTime, so timer jitter never reaches the sound.
 */
export class ClickScheduler {
  private context: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly scheduledClicks = new Set<ScheduledClick>();
  private pendingBeats: PendingBeat[] = [];
  private nextBeatTime = 0;
  private segmentStartTime = 0;
  private segmentBeatOffset = 0;
  private segmentBpm: number | null = null;
  private beatIndex = 0;
  private running = false;
  private generation = 0;
  private lookaheadSeconds = LOOKAHEAD_SECONDS;
  private lastBeatsPerBar: number | null = null;
  private lastSubdivision: Subdivision | null = null;
  private samples: SampleBuffers | null = null;
  private samplesPromise: Promise<SampleBuffers> | null = null;
  private samplesFailed = false;

  constructor(
    private readonly readSettings: () => SchedulerSettings,
    private readonly emitBeat: (beat: number, accent: BeatAccent, isStrong: boolean) => void,
    private readonly createContext: () => AudioContext = () => new AudioContext(),
    private readonly loadBuffers: BufferLoader = loadSampleBuffers,
  ) {}

  get isRunning(): boolean {
    return this.running;
  }

  setLookahead(seconds: number): void {
    const next = Math.max(LOOKAHEAD_SECONDS, seconds);
    if (next === this.lookaheadSeconds) return;
    this.lookaheadSeconds = next;
    if (this.running) this.schedule();
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    const generation = ++this.generation;
    try {
      const context = this.context ?? (this.context = this.createContext());
      if (context.state !== "running") await context.resume();
      this.samplesFailed = false;
      if (this.readSettings().soundType === "sample") {
        try {
          await this.ensureSamples();
        } catch (error) {
          console.warn("Sample load failed, falling back to synth", error);
        }
      }
      if (!this.running || generation !== this.generation) return;
      this.beatIndex = 0;
      this.lastBeatsPerBar = null;
      this.lastSubdivision = null;
      this.pendingBeats = [];
      const startTime = context.currentTime + START_DELAY_SECONDS;
      this.nextBeatTime = startTime;
      this.segmentStartTime = startTime;
      this.segmentBeatOffset = 0;
      this.segmentBpm = null;
      this.schedule();
      this.timer = setInterval(() => this.schedule(), SCHEDULER_INTERVAL_MS);
    } catch (error) {
      // A newer start() superseded this one; it owns the state now.
      if (generation !== this.generation) return;
      this.running = false;
      throw error;
    }
  }

  stop(): void {
    this.generation += 1;
    this.running = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.pendingBeats = [];
    this.cancelClicks(Number.NEGATIVE_INFINITY);
  }

  dispose(): void {
    this.stop();
    const context = this.context;
    this.context = null;
    this.samples = null;
    this.samplesPromise = null;
    this.samplesFailed = false;
    if (context) void context.close().catch(() => undefined);
  }

  private ensureSamples(): Promise<SampleBuffers> {
    if (this.samples) return Promise.resolve(this.samples);
    if (!this.samplesPromise) {
      const context = this.context;
      if (!context) return Promise.reject(new Error("Audio context is not ready"));
      this.samplesPromise = this.loadBuffers(context).then(
        (buffers) => {
          this.samples = buffers;
          return buffers;
        },
        (error: unknown) => {
          this.samplesPromise = null;
          this.samplesFailed = true;
          throw error;
        },
      );
    }
    return this.samplesPromise;
  }

  private warmSamples(): void {
    if (this.samples || this.samplesPromise || this.samplesFailed) return;
    void this.ensureSamples().catch((error: unknown) => {
      console.warn("Sample load failed, falling back to synth", error);
    });
  }

  /** Emits the latest beat whose audio time has passed, dropping stale bursts. */
  poll(): void {
    const context = this.context;
    if (!context || !this.running) return;

    const now = context.currentTime;
    let latest: PendingBeat | null = null;
    while (this.pendingBeats.length > 0 && this.pendingBeats[0]!.time <= now) {
      latest = this.pendingBeats.shift() ?? null;
    }
    if (latest) {
      this.emitBeat(latest.beat, latest.accent, latest.accent === "strong");
    }
  }

  private schedule(): void {
    const context = this.context;
    if (!context || !this.running) return;

    const now = context.currentTime;
    const initial = this.readSettings();
    if (initial.soundType === "sample") this.warmSamples();
    const beatsPerBar = Math.max(1, initial.beatsPerBar);
    const gridChanged =
      this.lastBeatsPerBar !== null &&
      (this.lastBeatsPerBar !== beatsPerBar || this.lastSubdivision !== initial.subdivision);

    if (gridChanged) {
      const nextPending = this.pendingBeats.find((beat) => beat.time > now);
      const resumeAt = nextPending?.time ?? this.nextBeatTime;
      this.cancelClicks(now);
      this.pendingBeats = this.pendingBeats.filter((beat) => beat.time <= now);
      this.beatIndex = 0;
      this.nextBeatTime = resumeAt;
      this.segmentStartTime = resumeAt;
      this.segmentBeatOffset = 0;
      this.segmentBpm = null;
    }
    this.lastBeatsPerBar = beatsPerBar;
    this.lastSubdivision = initial.subdivision;

    // A late tick must not schedule beats in the past: they would all click at once.
    if (this.nextBeatTime < now) {
      const snapped = now + START_DELAY_SECONDS;
      this.nextBeatTime = snapped;
      this.segmentStartTime = snapped;
      this.segmentBeatOffset = 0;
      this.segmentBpm = null;
    }

    while (this.nextBeatTime < now + this.lookaheadSeconds) {
      const settings = this.readSettings();
      const beats = Math.max(1, settings.beatsPerBar);
      const beat = this.beatIndex % beats;
      const accent = settings.beatAccents[beat] ?? (beat === 0 ? "strong" : "normal");
      const isStrong = accent === "strong";
      const beatInterval = beatIntervalSeconds(settings.bpm);
      if (this.segmentBpm !== settings.bpm) {
        this.segmentBpm = settings.bpm;
        this.segmentStartTime = this.nextBeatTime;
        this.segmentBeatOffset = 0;
      }
      // Beat times come from an anchor and an integer offset, so rounding never accumulates.
      const beatTime = this.segmentStartTime + this.segmentBeatOffset * beatInterval;
      const step = subdivisionStepSeconds(settings.bpm, settings.subdivision);

      if (!settings.muted && accent !== "mute") {
        this.playClick(beatTime, settings.soundType, isStrong ? "accent" : "beat", settings.volume);
        for (let sub = 1; sub < settings.subdivision; sub++) {
          this.playClick(
            beatTime + sub * step,
            settings.soundType,
            "sub",
            settings.volume,
          );
        }
      }
      this.pendingBeats.push({ time: beatTime, beat, accent });

      this.segmentBeatOffset += 1;
      this.nextBeatTime = this.segmentStartTime + this.segmentBeatOffset * beatInterval;
      this.beatIndex = (beat + 1) % beats;
    }

    // Keep the pending UI queue bounded while rAF is paused in a background tab.
    if (this.pendingBeats.length > 32) {
      this.pendingBeats = this.pendingBeats.filter((beat) => beat.time >= now - 4);
    }
  }

  playEndSignal(): void {
    const context = this.context;
    if (!context) return;
    const start = context.currentTime + 0.01;
    for (let index = 0; index < 3; index++) {
      const when = start + index * 0.18;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, when);
      envelope.gain.setValueAtTime(0, when);
      envelope.gain.linearRampToValueAtTime(0.25, when + 0.005);
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.start(when);
      oscillator.stop(when + 0.14);
      const click: ScheduledClick = { time: when, source: oscillator, envelope };
      this.scheduledClicks.add(click);
      oscillator.onended = () => {
        this.scheduledClicks.delete(click);
        oscillator.disconnect();
        envelope.disconnect();
      };
    }
  }

  private cancelClicks(afterTime: number): void {
    const now = this.context?.currentTime ?? 0;
    for (const click of this.scheduledClicks) {
      if (click.time <= afterTime) continue;
      this.scheduledClicks.delete(click);
      try {
        if (click.time <= now) {
          // Fade already sounding clicks so stopping mid-tail does not pop.
          const param = click.envelope.gain;
          param.setValueAtTime(param.value, now);
          param.linearRampToValueAtTime(0, now + 0.005);
          click.source.stop(now + 0.005);
          // onended disconnects the nodes once the fade finishes.
          continue;
        }
        click.source.stop();
      } catch {
        // already stopped or never started
      }
      click.source.disconnect();
      click.envelope.disconnect();
    }
  }

  private playClick(
    time: number,
    soundType: SoundType,
    level: ClickLevel,
    volume: number,
  ): void {
    const context = this.context;
    if (!context) return;

    const levelGain = level === "accent" ? 1 : level === "sub" ? 0.35 : 0.7;
    let synthType: SynthSoundType;
    if (soundType === "sample") {
      const buffer = level === "accent" ? this.samples?.accent : this.samples?.normal;
      if (buffer) {
        this.playSample(time, buffer, levelGain, volume);
        return;
      }
      // Keep sounding while the sample files are loading or unavailable.
      synthType = "wood";
    } else {
      synthType = soundType;
    }

    const timbre = TIMBRES[synthType];
    const pitch = level === "accent" ? 1.5 : level === "sub" ? 0.8 : 1;
    const amplitude = timbre.gain * levelGain * Math.max(0, Math.min(1, volume));
    if (amplitude <= 0) return;
    const when = Math.max(time, context.currentTime);

    for (const partial of timbre.partials) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = partial.wave;
      oscillator.frequency.setValueAtTime(timbre.frequency * pitch * partial.ratio, when);
      envelope.gain.setValueAtTime(0, when);
      envelope.gain.linearRampToValueAtTime(amplitude * partial.amp, when + 0.002);
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + timbre.decay);
      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.start(when);
      oscillator.stop(when + timbre.decay + 0.02);

      const click: ScheduledClick = { time: when, source: oscillator, envelope };
      this.scheduledClicks.add(click);
      oscillator.onended = () => {
        this.scheduledClicks.delete(click);
        oscillator.disconnect();
        envelope.disconnect();
      };
    }
  }

  private playSample(
    time: number,
    buffer: AudioBuffer,
    levelGain: number,
    volume: number,
  ): void {
    const context = this.context;
    if (!context) return;

    const amplitude = levelGain * Math.max(0, Math.min(1, volume));
    if (amplitude <= 0) return;
    const when = Math.max(time, context.currentTime);
    const source = context.createBufferSource();
    const envelope = context.createGain();
    source.buffer = buffer;
    envelope.gain.setValueAtTime(amplitude, when);
    source.connect(envelope);
    envelope.connect(context.destination);
    source.start(when);

    const click: ScheduledClick = { time: when, source, envelope };
    this.scheduledClicks.add(click);
    source.onended = () => {
      this.scheduledClicks.delete(click);
      source.disconnect();
      envelope.disconnect();
    };
  }
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

export function useMetronomeAudio({
  initialBpm = 120,
  initialSubdivision = 1,
  initialSoundType = "wood",
  initialVolume = 1,
  initialMuted = false,
  beatsPerBar,
  beatAccents,
  wakeLockEnabled = true,
  onBeat,
}: UseMetronomeAudioOptions): UseMetronomeAudioReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpmState] = useState(() => clampBpm(initialBpm));
  const [subdivision, setSubdivisionState] = useState<Subdivision>(initialSubdivision);
  const [soundType, setSoundTypeState] = useState<SoundType>(initialSoundType);
  const [volume, setVolumeState] = useState(() => clampVolume(initialVolume));
  const [muted, setMutedState] = useState(initialMuted);
  const [currentBeat, setCurrentBeat] = useState<number>(-1);
  const [pulseTick, setPulseTick] = useState(0);
  const [startError, setStartError] = useState(false);

  const bpmRef = useRef(bpm);
  const subdivisionRef = useRef(subdivision);
  const soundTypeRef = useRef(soundType);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const beatsPerBarRef = useRef(beatsPerBar);
  const beatAccentsRef = useRef(beatAccents);
  const onBeatRef = useRef(onBeat);
  const isPlayingRef = useRef(isPlaying);
  const wakeLockEnabledRef = useRef(wakeLockEnabled);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const wakeLockPendingRef = useRef(false);
  const engineRef = useRef<ClickScheduler | null>(null);
  const rafRef = useRef<number | null>(null);

  bpmRef.current = bpm;
  subdivisionRef.current = subdivision;
  soundTypeRef.current = soundType;
  volumeRef.current = volume;
  mutedRef.current = muted;
  beatsPerBarRef.current = beatsPerBar;
  beatAccentsRef.current = beatAccents;
  onBeatRef.current = onBeat;
  isPlayingRef.current = isPlaying;
  wakeLockEnabledRef.current = wakeLockEnabled;

  const getEngine = useCallback((): ClickScheduler => {
    if (!engineRef.current) {
      engineRef.current = new ClickScheduler(
        () => ({
          bpm: bpmRef.current,
          beatsPerBar: beatsPerBarRef.current,
          beatAccents: beatAccentsRef.current,
          subdivision: subdivisionRef.current,
          soundType: soundTypeRef.current,
          volume: volumeRef.current,
          muted: mutedRef.current,
        }),
        (beat, accent, isStrong) => {
          setCurrentBeat(beat);
          setPulseTick((tick) => tick + 1);
          onBeatRef.current?.(beat, isStrong, accent);
        },
      );
    }
    return engineRef.current;
  }, []);

  const stopUiLoop = useCallback(() => {
    if (rafRef.current !== null) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startUiLoop = useCallback(() => {
    if (rafRef.current !== null || typeof requestAnimationFrame !== "function") return;
    const tick = () => {
      rafRef.current = null;
      if (!isPlayingRef.current) return;
      engineRef.current?.poll();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const releaseWakeLock = useCallback(() => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (lock) void lock.release().catch(() => undefined);
  }, []);

  const requestWakeLock = useCallback(() => {
    if (!wakeLockEnabledRef.current || wakeLockRef.current || wakeLockPendingRef.current) return;
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    wakeLockPendingRef.current = true;
    navigator.wakeLock
      .request("screen")
      .then((lock) => {
        const hidden =
          typeof document !== "undefined" && document.visibilityState === "hidden";
        if (!wakeLockEnabledRef.current || !isPlayingRef.current || hidden) {
          void lock.release().catch(() => undefined);
          return;
        }
        wakeLockRef.current = lock;
        lock.addEventListener("release", () => {
          if (wakeLockRef.current === lock) wakeLockRef.current = null;
        });
      })
      .catch(() => undefined)
      .finally(() => {
        wakeLockPendingRef.current = false;
      });
  }, []);

  const start = useCallback(() => {
    isPlayingRef.current = true;
    setIsPlaying(true);
    setStartError(false);
    requestWakeLock();
    const engine = getEngine();
    const hidden = typeof document !== "undefined" && document.visibilityState === "hidden";
    engine.setLookahead(hidden ? HIDDEN_LOOKAHEAD_SECONDS : LOOKAHEAD_SECONDS);
    startUiLoop();
    void engine.start().catch((error: unknown) => {
      console.error("Metronome start failed", error);
      stopUiLoop();
      isPlayingRef.current = false;
      setIsPlaying(false);
      setStartError(true);
      setCurrentBeat(-1);
      releaseWakeLock();
    });
  }, [getEngine, releaseWakeLock, requestWakeLock, startUiLoop, stopUiLoop]);

  const stop = useCallback(() => {
    isPlayingRef.current = false;
    stopUiLoop();
    engineRef.current?.stop();
    releaseWakeLock();
    setIsPlaying(false);
    setCurrentBeat(-1);
  }, [releaseWakeLock, stopUiLoop]);

  const toggle = useCallback(() => {
    if (isPlayingRef.current) {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  const setBpm = useCallback((next: number | ((prev: number) => number)) => {
    setBpmState((prev) => {
      const raw = typeof next === "function" ? next(prev) : next;
      return clampBpm(raw);
    });
  }, []);

  const setSubdivision = useCallback((nextSub: Subdivision) => {
    setSubdivisionState(nextSub);
  }, []);

  const setSoundType = useCallback((nextSound: SoundType) => {
    setSoundTypeState(nextSound);
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    setVolumeState(clampVolume(nextVolume));
  }, []);

  const setMuted = useCallback((nextMuted: boolean) => {
    setMutedState(nextMuted);
  }, []);

  const playEndSignal = useCallback(() => {
    engineRef.current?.playEndSignal();
  }, []);

  useEffect(() => {
    if (!wakeLockEnabled) {
      releaseWakeLock();
    } else if (isPlayingRef.current) {
      requestWakeLock();
    }
  }, [wakeLockEnabled, releaseWakeLock, requestWakeLock]);

  useEffect(() => {
    const onVisibilityChange = () => {
      const hidden = document.visibilityState === "hidden";
      engineRef.current?.setLookahead(hidden ? HIDDEN_LOOKAHEAD_SECONDS : LOOKAHEAD_SECONDS);
      if (hidden) {
        releaseWakeLock();
      } else if (isPlayingRef.current) {
        requestWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopUiLoop();
      engineRef.current?.dispose();
      engineRef.current = null;
      releaseWakeLock();
    };
  }, [releaseWakeLock, requestWakeLock, stopUiLoop]);

  return {
    isPlaying,
    bpm,
    subdivision,
    soundType,
    volume,
    muted,
    currentBeat,
    pulseTick,
    startError,
    start,
    stop,
    toggle,
    setBpm,
    setSubdivision,
    setSoundType,
    setVolume,
    setMuted,
    playEndSignal,
  };
}
