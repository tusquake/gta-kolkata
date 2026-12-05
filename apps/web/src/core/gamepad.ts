/**
 * Standard Gamepad API support. Pure mapping functions (take a Gamepad-like object, return which
 * canonical key codes are held and how far to look) plus a small poller that feeds `Input`.
 */
import type { Input } from './input';

export interface PadLike {
  id?: string;
  connected?: boolean;
  mapping?: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value?: number }[];
}

/** Standard-mapping button indices. */
export const BTN = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  L3: 10,
  R3: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;

export interface PadConfig {
  /** Radial dead zone for both sticks (0..1). */
  deadzone: number;
  /** Stick response exponent: 1 = linear, 2 = fine control near the centre. */
  curve: number;
  /** Look speed at full deflection, in mouse-pixel equivalents per second. */
  lookSpeed: number;
  /** Left stick counts as a WASD press beyond this deflection (after dead zone). */
  moveThreshold: number;
  /** Trigger counts as pressed beyond this value. */
  triggerThreshold: number;
}

export const DEFAULT_PAD_CONFIG: PadConfig = {
  deadzone: 0.18,
  curve: 1.8,
  lookSpeed: 650,
  moveThreshold: 0.35,
  triggerThreshold: 0.35,
};

export type PadContext = 'foot' | 'driving' | 'photo';

export interface PadFrame {
  /** Canonical key codes held right now. */
  keys: Set<string>;
  /** Right stick after dead zone and curve, -1..1. */
  look: [number, number];
  /** Left stick after dead zone and curve, -1..1 (y negative = up). */
  move: [number, number];
  /** Start button is down (pause menu is handled by the caller on the rising edge). */
  start: boolean;
}

const clamp1 = (v: number): number => Math.max(-1, Math.min(1, v));

/** Radial dead zone with rescale so the output ramps from 0 at the edge of the zone. */
export function applyDeadzone(x: number, y: number, dz: number): [number, number] {
  const fx = Number.isFinite(x) ? x : 0;
  const fy = Number.isFinite(y) ? y : 0;
  const mag = Math.hypot(fx, fy);
  if (mag <= dz || mag === 0) return [0, 0];
  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  return [(fx / mag) * scaled, (fy / mag) * scaled];
}

/** Response curve: sign-preserving power on the stick magnitude. */
export function applyCurve(x: number, y: number, exponent: number): [number, number] {
  const mag = Math.hypot(x, y);
  if (mag === 0) return [0, 0];
  const out = Math.pow(Math.min(1, mag), exponent);
  return [clamp1((x / mag) * out), clamp1((y / mag) * out)];
}

export function stick(
  pad: PadLike,
  axisX: number,
  cfg: PadConfig = DEFAULT_PAD_CONFIG,
): [number, number] {
  const [dx, dy] = applyDeadzone(pad.axes[axisX] ?? 0, pad.axes[axisX + 1] ?? 0, cfg.deadzone);
  return applyCurve(dx, dy, cfg.curve);
}

function held(pad: PadLike, i: number, cfg: PadConfig, analog = false): boolean {
  const b = pad.buttons[i];
  if (!b) return false;
  return analog ? (b.value ?? (b.pressed ? 1 : 0)) > cfg.triggerThreshold || b.pressed : b.pressed;
}

/** Maps one polled gamepad to held keys, stick vectors and the Start flag. */
export function mapGamepad(
  pad: PadLike,
  ctx: PadContext,
  cfg: PadConfig = DEFAULT_PAD_CONFIG,
): PadFrame {
  const keys = new Set<string>();
  const move = stick(pad, 0, cfg);
  const look = stick(pad, 2, cfg);
  const btn = (i: number, analog = false) => held(pad, i, cfg, analog);

  if (ctx !== 'photo') {
    if (move[1] < -cfg.moveThreshold) keys.add('KeyW');
    if (move[1] > cfg.moveThreshold) keys.add('KeyS');
    if (move[0] < -cfg.moveThreshold) keys.add('KeyA');
    if (move[0] > cfg.moveThreshold) keys.add('KeyD');
  }

  if (ctx === 'photo') {
    if (btn(BTN.A)) keys.add('Enter');
    if (btn(BTN.B) || btn(BTN.Y)) keys.add('KeyC');
    if (btn(BTN.LEFT) || btn(BTN.LB)) keys.add('ArrowLeft');
    if (btn(BTN.RIGHT) || btn(BTN.RB)) keys.add('ArrowRight');
    if (btn(BTN.LT, true)) keys.add('Minus');
    if (btn(BTN.RT, true)) keys.add('Equal');
  } else {
    if (ctx === 'driving') {
      if (btn(BTN.A) || btn(BTN.RT, true)) keys.add('KeyW');
      if (btn(BTN.LT, true)) keys.add('KeyS');
      if (btn(BTN.B)) keys.add('Space'); // handbrake
      if (btn(BTN.R3)) keys.add('KeyH');
    } else {
      if (btn(BTN.A)) keys.add('Space'); // jump
      if (btn(BTN.B) || btn(BTN.L3)) keys.add('ShiftLeft'); // run
      if (btn(BTN.R3)) keys.add('KeyH');
      if (btn(BTN.RB)) keys.add('Period'); // punch
      if (btn(BTN.LB)) keys.add('Comma'); // kick
    }
    if (btn(BTN.X)) keys.add('KeyF'); // enter / exit
    if (btn(BTN.Y)) keys.add('KeyE'); // mission / interact
    if (btn(BTN.UP)) keys.add('KeyN'); // radio
    if (btn(BTN.DOWN)) keys.add('KeyX'); // talk
    if (btn(BTN.LEFT)) keys.add('KeyI'); // map
    if (btn(BTN.RIGHT)) keys.add('KeyQ'); // eat
    if (btn(BTN.BACK)) keys.add('Digit1'); // mission log
  }
  return { keys, look, move, start: btn(BTN.START) };
}

export type NavEvent = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';

/** Logical menu inputs held right now (d-pad, left stick, A confirm, B back). */
export function navHeld(pad: PadLike, cfg: PadConfig = DEFAULT_PAD_CONFIG): Set<NavEvent> {
  const s = new Set<NavEvent>();
  const [x, y] = applyDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, Math.max(cfg.deadzone, 0.5));
  if (pad.buttons[BTN.UP]?.pressed || y < 0) s.add('up');
  if (pad.buttons[BTN.DOWN]?.pressed || y > 0) s.add('down');
  if (pad.buttons[BTN.LEFT]?.pressed || x < 0) s.add('left');
  if (pad.buttons[BTN.RIGHT]?.pressed || x > 0) s.add('right');
  if (pad.buttons[BTN.A]?.pressed) s.add('confirm');
  if (pad.buttons[BTN.B]?.pressed) s.add('back');
  return s;
}

/** Rising edges between two held sets. */
export function risingEdges<T>(prev: ReadonlySet<T>, cur: ReadonlySet<T>): T[] {
  return [...cur].filter((e) => !prev.has(e));
}

/** First usable connected pad (standard mapping preferred), or null. */
export function pickPad(pads: ArrayLike<PadLike | null>): PadLike | null {
  let fallback: PadLike | null = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || p.connected === false) continue;
    if (p.mapping === 'standard') return p;
    if (!fallback && p.buttons.length >= 16 && p.axes.length >= 4) fallback = p;
  }
  return fallback;
}

/** Polls the gamepad each frame and feeds `Input` (virtual keys + look). */
export class GamepadController {
  private heldKeys = new Set<string>();
  private prevStart = false;
  private prevNav = new Set<NavEvent>();
  /** Which pad id was last seen, to announce connects once. */
  private seenId = '';
  onConnect: ((id: string) => void) | null = null;
  cfg: PadConfig = { ...DEFAULT_PAD_CONFIG };

  constructor(
    private readonly input: Input,
    private readonly getPads: () => ArrayLike<PadLike | null> = () =>
      (typeof navigator !== 'undefined' && navigator.getGamepads?.()) || [],
  ) {
    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', (e) => {
        const id = (e as GamepadEvent).gamepad?.id ?? 'gamepad';
        this.seenId = id;
        this.onConnect?.(id);
      });
      window.addEventListener('gamepaddisconnected', () => this.release());
    }
  }

  private release(): void {
    for (const k of this.heldKeys) this.input.setVirtual(k, false);
    this.heldKeys.clear();
    this.prevStart = false;
    this.prevNav.clear();
  }

  /** True when a controller is plugged in and has been touched (browsers hide it until then). */
  get connected(): boolean {
    return pickPad(this.getPads()) !== null;
  }

  /**
   * Call once per frame. `ctx` picks the button layout; `uiOpen` switches to menu navigation (no
   * game input). Returns the menu navigation events and whether Start was just pressed.
   */
  poll(dt: number, ctx: PadContext, uiOpen: boolean): { nav: NavEvent[]; startPressed: boolean } {
    const pad = pickPad(this.getPads());
    if (!pad) {
      if (this.heldKeys.size) this.release();
      return { nav: [], startPressed: false };
    }
    if (!this.seenId) {
      this.seenId = pad.id ?? 'gamepad';
      this.onConnect?.(this.seenId);
    }
    const frame = mapGamepad(pad, ctx, this.cfg);
    const startPressed = frame.start && !this.prevStart;
    this.prevStart = frame.start;

    const nowNav = navHeld(pad, this.cfg);
    const nav = uiOpen ? risingEdges(this.prevNav, nowNav) : [];
    this.prevNav = nowNav;

    const want = uiOpen ? new Set<string>() : frame.keys;
    for (const k of this.heldKeys) if (!want.has(k)) this.input.setVirtual(k, false);
    for (const k of want) if (!this.heldKeys.has(k)) this.input.setVirtual(k, true);
    this.heldKeys = new Set(want);

    if (!uiOpen) {
      this.input.addLook(
        frame.look[0] * this.cfg.lookSpeed * dt,
        frame.look[1] * this.cfg.lookSpeed * dt,
      );
    }
    return { nav, startPressed };
  }
}
