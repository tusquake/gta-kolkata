/**
 * CR02 Sit spots (pure): ten places to sit down (key 9): a fixed list of ghat steps and park
 * benches plus tea-stall stools derived from the world's chai stalls. At a chai stool you can
 * order a cha (E) for a small stamina and health boost over a few seconds.
 */

export type SitKind = 'stool' | 'bench' | 'ghat';

export interface SitSpot {
  id: string;
  x: number;
  z: number;
  /** Heading the sitter faces (forward = (sin yaw, cos yaw)). */
  yaw: number;
  kind: SitKind;
  /** True at a tea stall: you can order a cha while sitting. */
  chai: boolean;
}

/** Fixed spots beside landmark sites (ghat steps by the river, park and Maidan benches). */
export const FIXED_SIT_SPOTS: readonly SitSpot[] = [
  { id: 'princep-steps', x: 46, z: -62, yaw: -Math.PI / 2, kind: 'ghat', chai: false },
  { id: 'mullick-steps', x: 96, z: 252, yaw: -Math.PI / 2, kind: 'ghat', chai: false },
  { id: 'millennium-bench-a', x: 108, z: 308, yaw: Math.PI / 2, kind: 'bench', chai: false },
  { id: 'millennium-bench-b', x: 138, z: 308, yaw: -Math.PI / 2, kind: 'bench', chai: false },
  { id: 'victoria-bench', x: 190, z: 176, yaw: Math.PI, kind: 'bench', chai: false },
  { id: 'sarobar-bench', x: -312, z: -226, yaw: Math.PI / 2, kind: 'bench', chai: false },
];

export const MAX_STOOLS = 6;
const STOOL_SPACING = 40;

/** Stall type of a chai stall in world/landmarks/streetLife.ts. */
const CHAI = 0;

/**
 * All sit spots: the fixed list plus a stool beside up to six chai stalls (at least 40 m apart so
 * they do not bunch up). With four or more chai stalls in the world that makes ten or more.
 */
export function buildSitSpots(
  stalls: readonly { x: number; z: number; type: number }[],
): SitSpot[] {
  const out: SitSpot[] = [...FIXED_SIT_SPOTS];
  const taken: { x: number; z: number }[] = [];
  const chai = stalls.filter((s) => s.type === CHAI);
  for (const s of chai) {
    if (taken.length >= MAX_STOOLS) break;
    if (taken.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < STOOL_SPACING)) continue;
    taken.push(s);
    out.push({
      id: `stool-${taken.length}`,
      x: s.x + 1.6,
      z: s.z + 0.4,
      yaw: -Math.PI / 2,
      kind: 'stool',
      chai: true,
    });
  }
  return out;
}

/** The closest spot within `maxDist` metres, or null. */
export function nearestSpot(
  spots: readonly SitSpot[],
  x: number,
  z: number,
  maxDist = 3.5,
): SitSpot | null {
  let best: SitSpot | null = null;
  let bd = maxDist;
  for (const s of spots) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

export const CHAI_PRICE = 10;
export const CHAI_SECONDS = 12;
export const CHAI_STAMINA_PER_SECOND = 4;
export const CHAI_HEALTH_PER_SECOND = 1.5;

/** A cha being sipped: gives stamina and health each second until it is finished. */
export class ChaiBoost {
  private left = 0;

  get active(): boolean {
    return this.left > 0;
  }

  get remaining(): number {
    return this.left;
  }

  start(): void {
    this.left = CHAI_SECONDS;
  }

  stop(): void {
    this.left = 0;
  }

  /** Advances time; returns the stamina and health to hand out for `dt` seconds. */
  tick(dt: number): { stamina: number; health: number } {
    if (this.left <= 0 || !(dt > 0)) return { stamina: 0, health: 0 };
    const used = Math.min(dt, this.left);
    this.left -= used;
    return {
      stamina: used * CHAI_STAMINA_PER_SECOND,
      health: used * CHAI_HEALTH_PER_SECOND,
    };
  }
}
