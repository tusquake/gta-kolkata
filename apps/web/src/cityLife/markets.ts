/** CL02 dawn markets, pure: how busy a flower or fish market is and where people and goods go. */
import type { Pose } from '../characters/characterModel';
import { clamp01, dayWindow } from './shared';

export type MarketKind = 'flower' | 'fish';

export interface MarketSpot {
  id: string;
  kind: MarketKind;
  x: number;
  z: number;
  /** Direction the row of stalls runs along (radians, forward = (sin, cos)). */
  heading: number;
}

export interface MarketActivity {
  vendors: number;
  buyers: number;
  /** 0..1 how much stock (marigold piles, fish crates) is laid out. */
  stock: number;
  /** 0..1 how loud the calling out is (kept quiet). */
  sound: number;
}

/** 0..1 how busy: 04:30 opening, a peak early on, winding down by 09:00. */
export function marketEnvelope(hour: number): number {
  return dayWindow(hour, 4.5, 5.6, 7.4, 9);
}

export function marketActivity(
  hour: number,
  spot: Pick<MarketSpot, 'kind'>,
  rain = 0,
): MarketActivity {
  const env = marketEnvelope(hour);
  // Stock is laid out a little before the crowd arrives and left a little after.
  const stock = dayWindow(hour, 4, 4.8, 8.6, 9.6);
  const fish = spot.kind === 'fish';
  return {
    vendors: Math.round(env * (fish ? 3 : 4)),
    buyers: Math.round(env * (fish ? 5 : 4) * (1 - 0.4 * clamp01(rain))),
    stock,
    sound: env * 0.25,
  };
}

export interface MarketFigure {
  x: number;
  z: number;
  heading: number;
  role: 'vendor' | 'buyer';
}
export interface MarketProp {
  x: number;
  z: number;
  kind: 'marigold' | 'crate';
  color: number;
  /** Size scale. */
  s: number;
}

const MARIGOLD = [0xff9f1c, 0xf5b81a, 0xe8590c, 0xffc83d];
const FISH_CRATE = [0x7a8b99, 0x5f7a8a, 0x8fa3ad];

/** Places piles in a row along the spot, vendors behind them and buyers in front. */
export function marketLayout(
  spot: MarketSpot,
  act: MarketActivity,
): { figures: MarketFigure[]; props: MarketProp[] } {
  const tx = Math.sin(spot.heading);
  const tz = Math.cos(spot.heading);
  // Lateral (to the left of the row direction).
  const nx = tz;
  const nz = -tx;
  const at = (u: number, v: number) => ({
    x: spot.x + tx * u + nx * v,
    z: spot.z + tz * u + nz * v,
  });
  const props: MarketProp[] = [];
  const piles = Math.round(5 * act.stock);
  for (let k = 0; k < piles; k++) {
    const p = at((k - 2) * 1.5, 0);
    if (spot.kind === 'flower')
      props.push({
        ...p,
        kind: 'marigold',
        color: MARIGOLD[k % MARIGOLD.length]!,
        s: 0.8 + (k % 3) * 0.12,
      });
    else props.push({ ...p, kind: 'crate', color: FISH_CRATE[k % FISH_CRATE.length]!, s: 0.9 });
  }
  const figures: MarketFigure[] = [];
  for (let k = 0; k < act.vendors; k++) {
    const p = at((k - (act.vendors - 1) / 2) * 1.9, 1.1);
    figures.push({ ...p, heading: spot.heading + Math.PI / 2, role: 'vendor' });
  }
  for (let k = 0; k < act.buyers; k++) {
    const p = at((k - (act.buyers - 1) / 2) * 1.6 + (k % 2) * 0.3, -1.5 - (k % 3) * 0.5);
    figures.push({ ...p, heading: spot.heading - Math.PI / 2 + (k % 2) * 0.3, role: 'buyer' });
  }
  return { figures, props };
}

/** Flower vendors sit and call out; fish sellers stand; buyers bend to look now and then. */
export function marketPose(
  t: number,
  kind: MarketKind,
  role: 'vendor' | 'buyer',
  i: number,
): Pose | null {
  if (role === 'vendor')
    return kind === 'flower' ? 'sit' : Math.sin(t * 0.5 + i) > 0.8 ? 'wave' : null;
  return Math.sin(t * 0.4 + i * 1.7) > 0.3 ? 'bend' : null;
}
