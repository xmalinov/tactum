import { useCallback, useMemo, useRef, useState } from "preact/hooks";
import {
  type BeatAccent,
  clampBpm,
  useMetronomeAudio,
} from "../hooks/useMetronomeAudio";
import { BeatOrbs } from "./components/BeatOrbs";
import { SettingsCapsules } from "./components/SettingsCapsules";
import { TempoDisplay } from "./components/TempoDisplay";
import { TempoWheel } from "./components/TempoWheel";
import { TopBar } from "./components/TopBar";
import { Transport } from "./components/Transport";
import { useKeyboardControls } from "./hooks/useKeyboardControls";
import { useTapTempo } from "./hooks/useTapTempo";
import { canStartScreenPulse } from "./lib/motion";
import {
  type TimeSignatureOption,
  beatsOf,
  createDefaultAccents,
  nextAccent,
  nextSoundType,
  nextSubdivision,
  resizeAccents,
} from "./lib/pattern";

export function App() {
  const [signature, setSignature] = useState<TimeSignatureOption>("4/4");
  const beatsPerBar = useMemo(() => beatsOf(signature), [signature]);
  const [beatAccents, setBeatAccents] = useState<BeatAccent[]>(() => createDefaultAccents(4));
  const [wakeLockActive, setWakeLockActive] = useState(true);
  const [screenPulseEnabled, setScreenPulseEnabled] = useState(true);
  const [vignetteFlashKey, setVignetteFlashKey] = useState(0);
  const [signatureMenuOpen, setSignatureMenuOpen] = useState(false);
  const lastScreenPulseAtRef = useRef(Number.NEGATIVE_INFINITY);

  const handleBeat = useCallback(
    (_beatIndex: number, isStrong: boolean) => {
      const now = performance.now();
      if (isStrong && screenPulseEnabled && canStartScreenPulse(now, lastScreenPulseAtRef.current)) {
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
    currentBeat,
    pulseTick,
    toggle,
    setBpm,
    setSubdivision,
    setSoundType,
  } = useMetronomeAudio({
    initialBpm: 120,
    initialSubdivision: 1,
    initialSoundType: "wood",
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

  const handleSelectSignature = (nextSignature: TimeSignatureOption) => {
    setSignature(nextSignature);
    setBeatAccents((previous) => resizeAccents(previous, beatsOf(nextSignature)));
    setSignatureMenuOpen(false);
  };

  const handleOrbClick = (index: number) => {
    setBeatAccents((previous) =>
      previous.map((accent, beatIndex) => (beatIndex === index ? nextAccent(accent) : accent)),
    );
  };

  const handleCycleSubdivision = () => setSubdivision(nextSubdivision(subdivision));
  const handleCycleSound = () => setSoundType(nextSoundType(soundType));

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
          wakeLockActive={wakeLockActive}
          screenPulseEnabled={screenPulseEnabled}
          onToggleWakeLock={() => setWakeLockActive((value) => !value)}
          onToggleScreenPulse={() => setScreenPulseEnabled((value) => !value)}
        />
        <BeatOrbs
          accents={beatAccents}
          currentBeat={currentBeat}
          isPlaying={isPlaying}
          onCycle={handleOrbClick}
        />
      </header>

      <section class="wheel-zone">
        <TempoWheel
          bpm={bpm}
          isPlaying={isPlaying}
          pulseTick={pulseTick}
          onBpmChange={setBpm}
        >
          <TempoDisplay bpm={bpm} onStep={stepBpm} />
        </TempoWheel>

        <SettingsCapsules
          signature={signature}
          subdivision={subdivision}
          soundType={soundType}
          menuOpen={signatureMenuOpen}
          onToggleMenu={() => setSignatureMenuOpen((open) => !open)}
          onSelectSignature={handleSelectSignature}
          onCycleSubdivision={handleCycleSubdivision}
          onCycleSound={handleCycleSound}
        />
      </section>

      <Transport
        isPlaying={isPlaying}
        tapRippleKey={tapRippleKey}
        onTap={tap}
        onToggle={toggle}
      />
    </main>
  );
}
