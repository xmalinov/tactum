const MIN_SCREEN_PULSE_INTERVAL_MS = 334;

export function canStartScreenPulse(now: number, lastPulseAt: number): boolean {
  return now - lastPulseAt >= MIN_SCREEN_PULSE_INTERVAL_MS;
}
