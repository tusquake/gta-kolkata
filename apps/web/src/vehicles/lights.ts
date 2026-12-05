import * as THREE from 'three';
import { groundOffset, type VehicleSpec } from './vehicleSpecs';

/** Headlights go on after dusk, before dawn, and whenever the rain is heavy enough to dim the day. */
export function lightsOn(hour: number, rain: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return h >= 18 || h < 5.5 || rain > 0.45;
}

/** Indicator blink period in seconds (one full on+off cycle). */
export const BLINK_PERIOD = 0.7;

/** 0 or 1: whether a blinking lamp is lit at time `t` (seconds). */
export function blinkPhase(t: number, period = BLINK_PERIOD): 0 | 1 {
  const p = (((t % period) + period) % period) / period;
  return p < 0.5 ? 1 : 0;
}

/** Brake lights: handbrake while rolling, or the throttle pushing against the direction of travel. */
export function isBraking(forwardSpeed: number, throttle: number, handbrake: boolean): boolean {
  if (Math.abs(forwardSpeed) < 0.6) return handbrake;
  if (handbrake) return true;
  return throttle !== 0 && Math.sign(throttle) !== Math.sign(forwardSpeed);
}

export type IndicatorSide = 'left' | 'right' | null;

/** Which indicator blinks for a steering input (+1 = right) at a given speed. */
export function indicatorFor(steer: number, speed: number): IndicatorSide {
  if (Math.abs(speed) < 1.5 || Math.abs(steer) < 0.45) return null;
  return steer > 0 ? 'right' : 'left';
}

/** Indicator side for an NPC following a path whose heading changes by `dHeading` (rad, + = left). */
export function indicatorForTurn(dHeading: number): IndicatorSide {
  if (Math.abs(dHeading) < 0.12) return null;
  return dHeading > 0 ? 'left' : 'right';
}

export interface LightState {
  headlights: boolean;
  braking: boolean;
  indicator: IndicatorSide;
  /** Blink phase from `blinkPhase`. */
  blink: 0 | 1;
}

const HEAD = new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false });
const TAIL_DIM = new THREE.MeshBasicMaterial({ color: 0x8a0f0f, toneMapped: false });
const TAIL_BRIGHT = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false });
const AMBER = new THREE.MeshBasicMaterial({ color: 0xffa31a, toneMapped: false });
const LAMP = new THREE.SphereGeometry(0.11, 8, 6);

/** Cone of light: bright at the lamp, fading to nothing (vertex colours + additive blending). */
function coneGeometry(): THREE.BufferGeometry {
  const len = 9;
  const g = new THREE.ConeGeometry(1.8, len, 10, 1, true);
  g.rotateX(-Math.PI / 2); // +y (apex) now points to -z; shifting by len/2 puts the apex at the lamp, opening to +z
  g.translate(0, 0, len / 2);
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const f = 1 - Math.min(1, Math.max(0, pos.getZ(i) / len)); // 1 at the lamp, 0 at the far end
    const k = 0.5 * f * f;
    col[i * 3] = k;
    col[i * 3 + 1] = k * 0.93;
    col[i * 3 + 2] = k * 0.62;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
let coneGeo: THREE.BufferGeometry | null = null;
let coneMat: THREE.MeshBasicMaterial | null = null;

/**
 * Visual-only lamps for a road vehicle: glowing headlamps with a faint light cone, tail lamps that
 * brighten when braking, and blinking indicators. No real scene lights are used.
 */
export class VehicleLights {
  readonly group = new THREE.Group();
  private readonly heads: THREE.Mesh[] = [];
  private readonly tails: THREE.Mesh[] = [];
  private readonly cones: THREE.Mesh[] = [];
  private readonly ind: Record<'left' | 'right', THREE.Mesh[]> = { left: [], right: [] };

  constructor(spec: VehicleSpec, withCones = true) {
    this.group.name = 'vehicle-lights';
    const front = spec.bodyLength / 2;
    // Ground sits at groundOffset (negative) below the body origin; lamps ride 0.6-1 m above it.
    const y = groundOffset(spec) + Math.max(0.6, Math.min(1, spec.half.y * 1.1 + 0.35));
    const narrow = spec.half.x < 0.45;
    const x = narrow ? 0 : Math.max(0.2, spec.half.x * 0.72);
    const xs = narrow ? [0] : [-x, x];
    if (!coneGeo) coneGeo = coneGeometry();
    if (!coneMat) {
      coneMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
    }
    for (const sx of xs) {
      const h = new THREE.Mesh(LAMP, HEAD);
      h.position.set(sx, y, front + 0.02);
      const t = new THREE.Mesh(LAMP, TAIL_DIM);
      t.position.set(sx, y, -front - 0.02);
      this.heads.push(h);
      this.tails.push(t);
      this.group.add(h, t);
      if (withCones) {
        const c = new THREE.Mesh(coneGeo, coneMat);
        c.position.set(sx, y - 0.1, front + 0.05);
        c.rotation.x = 0.06; // dips slightly towards the road
        c.frustumCulled = false;
        c.visible = false;
        this.cones.push(c);
        this.group.add(c);
      }
    }
    // Indicators sit at the outer corners (x > 0 is the vehicle's left when facing +z).
    const ix = narrow ? 0.22 : spec.half.x + 0.02;
    for (const [side, sign] of [
      ['left', 1],
      ['right', -1],
    ] as const) {
      for (const z of [front, -front]) {
        const m = new THREE.Mesh(LAMP, AMBER);
        m.position.set(sign * ix, y - 0.05, z + (z > 0 ? 0.01 : -0.01));
        m.visible = false;
        this.ind[side].push(m);
        this.group.add(m);
      }
    }
    this.group.visible = false;
  }

  /** Shows/hides the lamps for the given state. Cheap: no allocation. */
  set(s: LightState): void {
    const anyOn = s.headlights || s.braking || s.indicator !== null;
    this.group.visible = anyOn;
    if (!anyOn) return;
    for (const h of this.heads) h.visible = s.headlights;
    for (const c of this.cones) c.visible = s.headlights;
    const tailMat = s.braking ? TAIL_BRIGHT : TAIL_DIM;
    for (const t of this.tails) {
      t.visible = s.headlights || s.braking;
      t.material = tailMat;
    }
    for (const side of ['left', 'right'] as const) {
      const on = s.indicator === side && s.blink === 1;
      for (const m of this.ind[side]) m.visible = on;
    }
  }
}
