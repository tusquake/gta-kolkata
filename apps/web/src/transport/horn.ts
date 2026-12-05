/**
 * TR04: horn language. A press is classified as a short tap (polite "I am here"), a long press
 * (angry) or two quick taps (the "overtaking" double). Pure; the game feeds it the key state.
 */
export type HornKind = 'tap' | 'long' | 'double';

export const LONG_PRESS = 0.4;
export const DOUBLE_WINDOW = 0.35;
/** Minimum seconds between two accepted presses (spam guard). */
export const PRESS_COOLDOWN = 0.12;
/** Seconds between two angry long honks that raise chaos / startle pedestrians. */
export const LONG_EFFECT_COOLDOWN = 1.6;

export class HornClassifier {
  private down = false;
  private pressedAt = 0;
  private releasedAt = -99;
  private lastAccepted = -99;
  /** The current press was ignored (cooldown): it never becomes a long honk. */
  private ignored = false;
  private emittedLong = false;
  /** The previous press was a clean short tap (so a quick second one is a double). */
  private prevWasTap = false;
  private thisWasDouble = false;
  private lastLongEffect = -99;

  /** Feed the key state every frame; returns an event on the frame it is recognised. */
  update(isDown: boolean, now: number): HornKind | null {
    if (isDown && !this.down) {
      this.down = true;
      this.pressedAt = now;
      this.emittedLong = false;
      this.thisWasDouble = false;
      if (now - this.lastAccepted < PRESS_COOLDOWN) {
        this.ignored = true;
        return null;
      }
      this.ignored = false;
      this.lastAccepted = now;
      if (this.prevWasTap && now - this.releasedAt <= DOUBLE_WINDOW) {
        this.thisWasDouble = true;
        this.prevWasTap = false;
        return 'double';
      }
      return 'tap';
    }
    if (isDown && this.down) {
      if (
        !this.ignored &&
        !this.emittedLong &&
        !this.thisWasDouble &&
        now - this.pressedAt >= LONG_PRESS
      ) {
        this.emittedLong = true;
        return 'long';
      }
      return null;
    }
    if (!isDown && this.down) {
      this.down = false;
      this.releasedAt = now;
      this.prevWasTap =
        !this.ignored &&
        !this.emittedLong &&
        !this.thisWasDouble &&
        now - this.pressedAt < LONG_PRESS;
    }
    return null;
  }

  /** Whether a long honk may cause an effect now (rate-limits chaos); records it when true. */
  longEffectReady(now: number): boolean {
    if (now - this.lastLongEffect < LONG_EFFECT_COOLDOWN) return false;
    this.lastLongEffect = now;
    return true;
  }
}

export interface HornEffect {
  /** Pedestrian reaction radius (m) and whether they are startled (jump) or just glance. */
  pedestrianRadius: number;
  startle: boolean;
  /** Chaos meter amount (0 = none). */
  chaos: number;
  /** Cars within this range ahead move aside; 0 = traffic ignores it. */
  carRadius: number;
}

export function hornEffect(kind: HornKind): HornEffect {
  if (kind === 'tap') return { pedestrianRadius: 8, startle: false, chaos: 0, carRadius: 0 };
  if (kind === 'double') return { pedestrianRadius: 10, startle: false, chaos: 0, carRadius: 30 };
  return { pedestrianRadius: 22, startle: true, chaos: 0.6, carRadius: 25 };
}
