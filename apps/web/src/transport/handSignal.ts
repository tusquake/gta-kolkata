/**
 * TR03: traffic-police hand signals at busy crossings (pure logic).
 * An officer on duty at rush hour overrides the lights of their crossing: palm up = stop,
 * beckoning arm = go, with a short slowing phase in between.
 */
import { isRedLightViolation, redLightFine } from '../activities/fines';

export type HandSignal = 'go' | 'slow' | 'stop';
export type SignalLight = 'green' | 'yellow' | 'red';

/** Seconds of each phase of one police cycle (different from the lamp cycle on purpose). */
export const SIGNAL_CYCLE = { go: 16, slow: 3, stop: 11 };
export const SIGNAL_PERIOD = SIGNAL_CYCLE.go + SIGNAL_CYCLE.slow + SIGNAL_CYCLE.stop;

export function signalAt(time: number, offset: number): HandSignal {
  const t = (((time + offset) % SIGNAL_PERIOD) + SIGNAL_PERIOD) % SIGNAL_PERIOD;
  if (t < SIGNAL_CYCLE.go) return 'go';
  if (t < SIGNAL_CYCLE.go + SIGNAL_CYCLE.slow) return 'slow';
  return 'stop';
}

/** What the lights logic should show while the officer signals. */
export function signalToLight(s: HandSignal): SignalLight {
  return s === 'go' ? 'green' : s === 'slow' ? 'yellow' : 'red';
}

/** Officers stand in the middle at the morning and evening rush. */
export function policeOnDuty(hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return (h >= 8 && h < 11) || (h >= 17 && h < 20.5);
}

/** At most `max` busy crossings (the wide avenues, widest first). */
export function pickPoliceCrossings(
  crossings: readonly { index: number; half: number }[],
  max = 6,
): number[] {
  return crossings
    .filter((c) => c.half >= 6)
    .sort((a, b) => b.half - a.half || a.index - b.index)
    .slice(0, max)
    .map((c) => c.index);
}

export interface RunInput {
  prevAlong: number;
  along: number;
  lateral: number;
  half: number;
  speedKmh: number;
  signal: HandSignal;
  prevSignal: HandSignal;
}

/** True when this frame is the player running a hand-signalled stop (only the 'stop' phase counts). */
export function ranHandSignal(i: RunInput): boolean {
  return isRedLightViolation({
    prevAlong: i.prevAlong,
    along: i.along,
    lateral: i.lateral,
    half: i.half,
    speedKmh: i.speedKmh,
    redNow: i.signal === 'stop',
    redBefore: i.prevSignal === 'stop',
  });
}

/** The fine for running a hand signal: the red-light fine, a little softer. */
export function handSignalFine(speedKmh: number): number {
  return Math.max(100, redLightFine(speedKmh) - 100);
}
