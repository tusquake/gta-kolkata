/** Where you wake up after BUSTED / WASTED, and what it costs. Pure logic plus a route resolver. */
export interface Site {
  id: string;
  english: string;
  bengali: string;
  x: number;
  z: number;
}

/** Minimal route shape (npc/route.ts Route satisfies it). */
export interface RouteLike {
  closed: boolean;
  length: number;
  at(s: number): { x: number; y: number; z: number; nx: number; nz: number; half: number };
}

/**
 * Fixed anchors for the respawn sites. They are approximate map spots; `resolveSite` snaps each to
 * the nearest pavement so nobody ever wakes up inside a building.
 */
export const POLICE_ANCHORS: Site[] = [
  { id: 'thana-central', english: 'Central Thana', bengali: 'সেন্ট্রাল থানা', x: 60, z: 110 },
  { id: 'thana-maidan', english: 'Maidan Thana', bengali: 'ময়দান থানা', x: -120, z: -70 },
  { id: 'thana-river', english: 'Riverside Thana', bengali: 'নদীপাড় থানা', x: 150, z: -120 },
  { id: 'thana-north', english: 'North Thana', bengali: 'উত্তর থানা', x: -60, z: 200 },
];

export const HOSPITAL_ANCHORS: Site[] = [
  { id: 'hospital-seva', english: 'Seva Hospital', bengali: 'সেবা হাসপাতাল', x: 100, z: 20 },
  {
    id: 'hospital-shanti',
    english: 'Shanti Nursing Home',
    bengali: 'শান্তি নার্সিং হোম',
    x: -90,
    z: 40,
  },
  { id: 'hospital-north', english: 'Uttar Medical', bengali: 'উত্তর মেডিকেল', x: 20, z: -170 },
  { id: 'hospital-south', english: 'Dakshin Clinic', bengali: 'দক্ষিণ ক্লিনিক', x: -30, z: 230 },
];

/** Snaps a site to a spot on the nearest closed route's pavement (or leaves it if no routes). */
export function resolveSite(site: Site, routes: RouteLike[], step = 6): Site {
  let best: { x: number; z: number; d: number } | null = null;
  for (const r of routes) {
    if (!r.closed) continue;
    for (let s = 0; s < r.length; s += step) {
      const c = r.at(s);
      const d = Math.hypot(c.x - site.x, c.z - site.z);
      if (!best || d < best.d) {
        const off = c.half + 1.2; // on the kerb side, clear of traffic
        best = { x: c.x + c.nx * off, z: c.z + c.nz * off, d };
      }
    }
  }
  return best ? { ...site, x: best.x, z: best.z } : site;
}

export function nearestSite(from: { x: number; z: number }, sites: Site[]): Site {
  let best = sites[0]!;
  let bd = Infinity;
  for (const s of sites) {
    const d = Math.hypot(s.x - from.x, s.z - from.z);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** BUSTED fine: 10% of your money, at least ₹200, never more than you have. */
export function bustedFine(money: number): number {
  const m = Math.max(0, Math.floor(money));
  return Math.min(m, Math.max(200, Math.round(m * 0.1)));
}

/** WASTED hospital fee: ₹300, or half your money if that is less. */
export function hospitalFee(money: number): number {
  const m = Math.max(0, Math.floor(money));
  return Math.min(300, Math.floor(m / 2));
}
