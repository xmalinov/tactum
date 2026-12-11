import { useCallback, useEffect, useRef, useState } from "preact/hooks";

export type SoundType = "wood" | "pulse" | "click";
export type Subdivision = 1 | 2 | 3 | 4;
export type BeatAccent = "strong" | "normal" | "mute";

export interface UseMetronomeAudioOptions {
  initialBpm?: number;
  initialSubdivision?: Subdivision;
  initialSoundType?: SoundType;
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
  currentBeat: number;
  pulseTick: number;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  setBpm: (nextBpm: number | ((prev: number) => number)) => void;
  setSubdivision: (nextSub: Subdivision) => void;
  setSoundType: (nextSound: SoundType) => void;
}

export const LOOKAHEAD_SECONDS = 0.1;
export const SCHEDULER_INTERVAL_MS = 25;
const START_DELAY_SECONDS = 0.05;

export function clampBpm(value: number): number {
  return Math.max(30, Math.min(250, Math.round(value)));
}

export interface SchedulerSettings {
  bpm: number;
  beatsPerBar: number;
  beatAccents: BeatAccent[];
  subdivision: Subdivision;
  soundType: SoundType;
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

const TIMBRES: Record<SoundType, Timbre> = {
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
  private readonly uiTimers = new Set<ReturnType<typeof setTimeout>>();
  private readonly oscillators = new Set<OscillatorNode>();
  private nextBeatTime = 0;
  private beatIndex = 0;
  private running = false;
  private generation = 0;

  constructor(
    private readonly readSettings: () => SchedulerSettings,
    private readonly emitBeat: (beat: number, accent: BeatAccent, isStrong: boolean) => void,
    private readonly createContext: () => AudioContext = () => new AudioContext(),
  ) {}

  get isRunning(): boolean {
    return this.running;
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    const generation = ++this.generation;
    try {
      const context = this.context ?? (this.context = this.createContext());
      if (context.state !== "running") await context.resume();
      if (!this.running || generation !== this.generation) return;
      this.beatIndex = 0;
      this.nextBeatTime = context.currentTime + START_DELAY_SECONDS;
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
    for (const id of this.uiTimers) clearTimeout(id);
    this.uiTimers.clear();
    for (const oscillator of this.oscillators) {
      try {
        oscillator.stop();
      } catch {
        // already stopped or never started
      }
      oscillator.disconnect();
    }
    this.oscillators.clear();
  }

  dispose(): void {
    this.stop();
    const context = this.context;
    this.context = null;
    if (context) void context.close().catch(() => undefined);
  }

  private schedule(): void {
    const context = this.context;
    if (!context || !this.running) return;

    const now = context.currentTime;
    // A late tick must not schedule beats in the past: they would all click at once.
    if (this.nextBeatTime < now) {
      this.nextBeatTime = now + START_DELAY_SECONDS;
    }

    while (this.nextBeatTime < now + LOOKAHEAD_SECONDS) {
      const settings = this.readSettings();
      const beats = Math.max(1, settings.beatsPerBar);
      const beat = this.beatIndex % beats;
      const accent = settings.beatAccents[beat] ?? (beat === 0 ? "strong" : "normal");
      const isStrong = accent === "strong";
      const beatTime = this.nextBeatTime;
      const subdivision = settings.subdivision;
      const beatInterval = 60 / clampBpm(settings.bpm);
      const step = beatInterval / subdivision;

      if (accent !== "mute") {
        this.playClick(beatTime, settings.soundType, isStrong ? "accent" : "beat");
      }
      for (let sub = 1; sub < subdivision; sub++) {
        this.playClick(beatTime + sub * step, settings.soundType, "sub");
      }
      this.queueBeatEvent(beatTime, beat, accent);

      this.nextBeatTime = beatTime + beatInterval;
      this.beatIndex = (beat + 1) % beats;
    }
  }

  private queueBeatEvent(time: number, beat: number, accent: BeatAccent): void {
    const context = this.context;
    if (!context) return;

    const delay = Math.max(0, (time - context.currentTime) * 1000);
    const id = setTimeout(() => {
      this.uiTimers.delete(id);
      if (this.running) this.emitBeat(beat, accent, accent === "strong");
    }, delay);
    this.uiTimers.add(id);
  }

  private playClick(time: number, soundType: SoundType, level: ClickLevel): void {
    const context = this.context;
    if (!context) return;

    const timbre = TIMBRES[soundType];
    const pitch = level === "accent" ? 1.5 : level === "sub" ? 0.8 : 1;
    const amplitude = timbre.gain * (level === "accent" ? 1 : level === "sub" ? 0.35 : 0.7);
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
      this.oscillators.add(oscillator);
      oscillator.onended = () => {
        this.oscillators.delete(oscillator);
        oscillator.disconnect();
        envelope.disconnect();
      };
    }
  }
}

export function useMetronomeAudio({
  initialBpm = 120,
  initialSubdivision = 1,
  initialSoundType = "wood",
  beatsPerBar,
  beatAccents,
  wakeLockEnabled = true,
  onBeat,
}: UseMetronomeAudioOptions): UseMetronomeAudioReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpmState] = useState(() => clampBpm(initialBpm));
  const [subdivision, setSubdivisionState] = useState<Subdivision>(initialSubdivision);
  const [soundType, setSoundTypeState] = useState<SoundType>(initialSoundType);
  const [currentBeat, setCurrentBeat] = useState<number>(-1);
  const [pulseTick, setPulseTick] = useState(0);

  const bpmRef = useRef(bpm);
  const subdivisionRef = useRef(subdivision);
  const soundTypeRef = useRef(soundType);
  const beatsPerBarRef = useRef(beatsPerBar);
  const beatAccentsRef = useRef(beatAccents);
  const onBeatRef = useRef(onBeat);
  const isPlayingRef = useRef(isPlaying);
  const wakeLockEnabledRef = useRef(wakeLockEnabled);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const wakeLockPendingRef = useRef(false);
  const engineRef = useRef<ClickScheduler | null>(null);

  bpmRef.current = bpm;
  subdivisionRef.current = subdivision;
  soundTypeRef.current = soundType;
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
        if (!wakeLockEnabledRef.current || !isPlayingRef.current) {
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
    requestWakeLock();
    void getEngine()
      .start()
      .catch((error: unknown) => {
        console.error("Metronome start failed", error);
        isPlayingRef.current = false;
        setIsPlaying(false);
        setCurrentBeat(-1);
        releaseWakeLock();
      });
  }, [getEngine, releaseWakeLock, requestWakeLock]);

  const stop = useCallback(() => {
    isPlayingRef.current = false;
    engineRef.current?.stop();
    releaseWakeLock();
    setIsPlaying(false);
    setCurrentBeat(-1);
  }, [releaseWakeLock]);

  const toggle = useCallback(() => {
    if (isPlaying) {
      stop();
    } else {
      start();
    }
  }, [isPlaying, start, stop]);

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

  useEffect(() => {
    if (!wakeLockEnabled) {
      releaseWakeLock();
    } else if (isPlayingRef.current) {
      requestWakeLock();
    }
  }, [wakeLockEnabled, releaseWakeLock, requestWakeLock]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        releaseWakeLock();
      } else if (isPlayingRef.current) {
        requestWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      engineRef.current?.dispose();
      engineRef.current = null;
      releaseWakeLock();
    };
  }, [releaseWakeLock, requestWakeLock]);

  return {
    isPlaying,
    bpm,
    subdivision,
    soundType,
    currentBeat,
    pulseTick,
    start,
    stop,
    toggle,
    setBpm,
    setSubdivision,
    setSoundType,
  };
}
