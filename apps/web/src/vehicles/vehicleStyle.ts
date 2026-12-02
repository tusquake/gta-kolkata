export type VehicleArt = 'none' | 'maa-er-doa' | 'horn-ok-please' | 'stripes' | 'flowers';

/** Owner personalisation of a vehicle (see applyStyle in style.ts, prices in garage.ts). */
export interface VehicleStyle {
  /** Body paint (0xRRGGBB). */
  color: number;
  /** Marigold garland across the front. */
  garland: boolean;
  /** Small brass bell on the front. */
  bell: boolean;
  /** Painted art; the lorry-art sayings add a lettered board at the back. */
  art?: VehicleArt;
}

export const VEHICLE_ARTS: readonly VehicleArt[] = [
  'none',
  'maa-er-doa',
  'horn-ok-please',
  'stripes',
  'flowers',
];

/** Short original sayings painted on boards (respectful, in Bengali where possible). */
export const ART_SAYINGS: Partial<Record<VehicleArt, { main: string; sub?: string }>> = {
  'maa-er-doa': { main: 'মা-এর দোয়া', sub: 'আবার দেখা হবে' },
  'horn-ok-please': { main: 'Horn OK Please', sub: 'আবার দেখা হবে' },
};

export const isVehicleArt = (v: unknown): v is VehicleArt =>
  typeof v === 'string' && (VEHICLE_ARTS as readonly string[]).includes(v);

/** True for a plain integer colour 0..0xffffff. */
export const isColor = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffff;

/** Validates untrusted JSON into a VehicleStyle (null when it is not one). */
export function parseStyle(raw: unknown): VehicleStyle | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isColor(r['color'])) return null;
  if (typeof r['garland'] !== 'boolean' || typeof r['bell'] !== 'boolean') return null;
  const art = r['art'] === undefined ? 'none' : r['art'];
  if (!isVehicleArt(art)) return null;
  return { color: r['color'], garland: r['garland'], bell: r['bell'], art };
}
