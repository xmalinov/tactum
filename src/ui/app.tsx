import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { clampBpm } from "../audio/timing";
import {
  type BeatAccent,
  type SoundType,
  useMetronomeAudio,
} from "../hooks/useMetronomeAudio";
import { t, type Lang } from "../i18n";
import { loadSettings, saveSettings } from "../storage/settings";
import { BeatOrbs } from "./components/BeatOrbs";
import { SettingsCapsules } from "./components/SettingsCapsules";
import { TempoDisplay } from "./components/TempoDisplay";
import { TempoWheel } from "./components/TempoWheel";
import { TopBar } from "./components/TopBar";
import { Transport } from "./components/Transport";
import { useKeyboardControls } from "./hooks/useKeyboardControls";
import { useSessionTimer } from "./hooks/useSessionTimer";
import { useTapTempo } from "./hooks/useTapTempo";
import { canStartScreenPulse } from "./lib/motion";
import {
  type TimeSignatureOption,
  accentsOf,
  beatsOf,
  nextAccent,
  nextSubdivision,
  resizeAccents,
} from "./lib/pattern";
import { clampTimerMinutes } from "./lib/timer";

export function App() {
  const [initialSettings] = useState(loadSettings);
  const [signature, setSignature] = useState<TimeSignatureOption>(initialSettings.signature);
  const [beatAccents, setBeatAccents] = useState<BeatAccent[]>(() =>
    resizeAccents(initialSettings.beatAccents, beatsOf(initialSettings.signature)),
  );
  const [lang, setLang] = useState<Lang>(initialSettings.lang);
  const [wakeLockActive, setWakeLockActive] = useState(true);
  const [screenPulseEnabled, setScreenPulseEnabled] = useState(true);
  const [timerMinutes, setTimerMinutesState] = useState(() =>
    clampTimerMinutes(initialSettings.timerMinutes),
  );
  const [vignetteFlashKey, setVignetteFlashKey] = useState(0);
  const lastScreenPulseAtRef = useRef(Number.NEGATIVE_INFINITY);

  const beatsPerBar = useMemo(() => beatsOf(signature), [signature]);

  const handleBeat = useCallback(
    (_beatIndex: number, isStrong: boolean) => {
      const now = performance.now();
      if (
        isStrong &&
        screenPulseEnabled &&
        canStartScreenPulse(now, lastScreenPulseAtRef.current)
      ) {
        lastScreenPulseAtRef.current = now;
        setVignetteFlashKey((key) => key + 1);
      }
    },
    [screenPulseEnabled],
  );

  const {
    isPlaying,
    bpm,
    subdivision,
    soundType,
    volume,
    muted,
    currentBeat,
    pulseTick,
    startError,
    stop,
    toggle,
    setBpm,
    setSubdivision,
    setSoundType,
    setVolume,
    setMuted,
    playEndSignal,
  } = useMetronomeAudio({
    initialBpm: initialSettings.bpm,
    initialSubdivision: initialSettings.subdivision,
    initialSoundType: initialSettings.soundType,
    initialVolume: initialSettings.volume,
    initialMuted: initialSettings.muted,
    beatsPerBar,
    beatAccents,
    wakeLockEnabled: wakeLockActive,
    onBeat: handleBeat,
  });

  const stepBpm = useCallback(
    (direction: -1 | 1) => setBpm((previous) => clampBpm(previous + direction)),
    [setBpm],
  );

  const { tap, tapRippleKey } = useTapTempo(setBpm);
  useKeyboardControls({ onToggle: toggle, onStep: stepBpm });

  const handleTimerExpire = useCallback(() => {
    stop();
    playEndSignal();
  }, [stop, playEndSignal]);
  const timerRemainingSeconds = useSessionTimer({
    minutes: timerMinutes,
    active: isPlaying,
    onExpire: handleTimerExpire,
  });

  useEffect(() => {
    saveSettings({
      bpm,
      signature,
      subdivision,
      volume,
      muted,
      soundType,
      lang,
      beatAccents,
      timerMinutes,
    });
  }, [bpm, signature, subdivision, volume, muted, soundType, lang, beatAccents, timerMinutes]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t(lang, "title");
  }, [lang]);

  useEffect(() => {
    if (!isPlaying || !screenPulseEnabled) setVignetteFlashKey(0);
  }, [isPlaying, screenPulseEnabled]);

  const handleSelectSignature = (nextSignature: TimeSignatureOption) => {
    setSignature(nextSignature);
    setBeatAccents((previous) => accentsOf(nextSignature) ?? resizeAccents(previous, beatsOf(nextSignature)));
  };

  const handleTimerChange = (minutes: number) => setTimerMinutesState(clampTimerMinutes(minutes));

  const handleOrbClick = (index: number) => {
    setBeatAccents((previous) =>
      previous.map((accent, beatIndex) => (beatIndex === index ? nextAccent(accent) : accent)),
    );
  };

  const handleCycleSubdivision = () => setSubdivision(nextSubdivision(subdivision));
  const handleSelectSound = (nextSound: SoundType) => setSoundType(nextSound);
  const handleToggleLang = () => setLang((previous) => (previous === "en" ? "ru" : "en"));
  const handleToggleMuted = () => setMuted(!muted);

  return (
    <main class="metronome-shell h-[100dvh] overscroll-none select-none">
      {isPlaying && screenPulseEnabled && vignetteFlashKey > 0 && (
        <div
          key={vignetteFlashKey}
          class="screen-vignette screen-vignette--active"
          aria-hidden="true"
        />
      )}

      <header class="flex flex-col gap-2">
        <TopBar
          lang={lang}
          wakeLockActive={wakeLockActive}
          screenPulseEnabled={screenPulseEnabled}
          onToggleWakeLock={() => setWakeLockActive((value) => !value)}
          onToggleScreenPulse={() => setScreenPulseEnabled((value) => !value)}
          onToggleLang={handleToggleLang}
        />
        <BeatOrbs
          lang={lang}
          accents={beatAccents}
          currentBeat={currentBeat}
          isPlaying={isPlaying}
          onCycle={handleOrbClick}
        />
      </header>

      {startError && (
        <div class="start-error" role="alert">
          {t(lang, "startError")}
        </div>
      )}

      <section class="wheel-zone">
        <TempoWheel
          lang={lang}
          bpm={bpm}
          isPlaying={isPlaying}
          pulseTick={pulseTick}
          onBpmChange={setBpm}
        >
          <TempoDisplay lang={lang} bpm={bpm} onStep={stepBpm} />
        </TempoWheel>

        <SettingsCapsules
          lang={lang}
          signature={signature}
          subdivision={subdivision}
          soundType={soundType}
          volume={volume}
          muted={muted}
          timerMinutes={timerMinutes}
          timerRemainingSeconds={timerRemainingSeconds}
          isPlaying={isPlaying}
          onSelectSignature={handleSelectSignature}
          onCycleSubdivision={handleCycleSubdivision}
          onSelectSound={handleSelectSound}
          onVolumeChange={setVolume}
          onToggleMuted={handleToggleMuted}
          onTimerChange={handleTimerChange}
        />
      </section>

      <Transport
        lang={lang}
        isPlaying={isPlaying}
        tapRippleKey={tapRippleKey}
        pulseTick={pulseTick}
        onTap={tap}
        onToggle={toggle}
      />
    </main>
  );
}
