import { OPEN_ZONES, inZone } from '../world/constants';
import { ROADS } from '../world/roadData';
import type { Pt } from './common';
import { dist } from './common';

const STEP = 24;
const PAVEMENT_GAP = 2.6;
let cache: Pt[] | null = null;

/**
 * Pavement positions beside every ground-level road (both sides, sampled every ~24 m). Used to
 * place passengers, restaurants, properties and to land the player after a quick trip.
 */
export function pavementPoints(): readonly Pt[] {
  if (cache) return cache;
  const out: Pt[] = [];
  const cleared = OPEN_ZONES.filter((z) => z.clearRoads);
  for (const r of ROADS) {
    if (r.kind === 'bridge') continue;
    const off = r.width / 2 + PAVEMENT_GAP;
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i]!;
      const b = r.points[i + 1]!;
      if (a[1] !== 0 || b[1] !== 0) continue;
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (len < 1) continue;
      const nx = -(b[2] - a[2]) / len;
      const nz = (b[0] - a[0]) / len;
      const n = Math.max(1, Math.floor(len / STEP));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const cx = a[0] + (b[0] - a[0]) * t;
        const cz = a[2] + (b[2] - a[2]) * t;
        for (const s of [1, -1]) {
          const x = cx + nx * off * s;
          const z = cz + nz * off * s;
          if (Math.abs(x) < 46) continue; // the river
          if (cleared.some((zn) => inZone(zn, x, z))) continue;
          out.push({ x, z });
        }
      }
    }
  }
  cache = out;
  return out;
}

/** The pavement point closest to (x, z). */
export function pavementNear(x: number, z: number): Pt {
  let best: Pt = { x, z };
  let bd = Infinity;
  for (const p of pavementPoints()) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** A random pavement point whose distance from `from` lies in [min, max]; null if none. */
export function pavementBetween(
  from: Pt,
  min: number,
  max: number,
  rand: () => number,
  sameBank = true,
): Pt | null {
  const ok = pavementPoints().filter((p) => {
    const d = dist(p, from);
    return d >= min && d <= max && (!sameBank || p.x * from.x > 0);
  });
  if (!ok.length) return null;
  return ok[Math.floor(rand() * ok.length) % ok.length]!;
}
