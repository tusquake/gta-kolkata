import type { Bi, Pt } from './common';
import { dist } from './common';

export interface TravelDestination extends Pt {
  id: string;
  kind: 'landmark' | 'metro';
  name: Bi;
}

/** Fare by straight-line distance: cheap for short hops, capped. */
export function fareFor(distance: number, kind: 'landmark' | 'metro'): number {
  const raw = 20 + distance * 0.1;
  const f = kind === 'metro' ? raw * 0.7 : raw;
  return Math.min(150, Math.max(15, Math.round(f)));
}

export interface TravelBlockers {
  missionActive: boolean;
  wantedStars: number;
  inSacredPlace: boolean;
  /** Busy with something else (metro ride, race, mini-game, photo mode). */
  busy: boolean;
}

/** Why quick travel is not allowed right now, or null when it is. */
export function travelBlock(b: TravelBlockers): Bi | null {
  if (b.missionActive) return { bn: 'মিশনের সময় নয়', en: 'Not during a mission' };
  if (b.wantedStars > 0)
    return { bn: 'পুলিশ পিছনে, এখন নয়', en: 'Not while the police are after you' };
  if (b.inSacredPlace) return { bn: 'পবিত্র স্থানে এটা চলে না', en: 'Not inside a sacred place' };
  if (b.busy) return { bn: 'এখন সম্ভব নয়', en: 'Not possible right now' };
  return null;
}

/** Destinations sorted by distance from `from`, each with its fare. */
export function quote(
  from: Pt,
  dests: readonly TravelDestination[],
): (TravelDestination & { distance: number; fare: number })[] {
  return dests
    .map((d) => {
      const distance = dist(from, d);
      return { ...d, distance, fare: fareFor(distance, d.kind) };
    })
    .sort((a, b) => a.distance - b.distance);
}
