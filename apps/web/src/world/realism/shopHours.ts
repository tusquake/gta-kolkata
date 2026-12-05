/** W04: shop opening hours by shop type, weekday and festival. */

export type ShopKind =
  | 'sweets'
  | 'pharmacy'
  | 'tea'
  | 'cafe'
  | 'books'
  | 'textile'
  | 'hardware'
  | 'fruit'
  | 'general';

/** Places that are never "closed": worship, pandals and festival stages. */
export type AlwaysOpenKind = 'worship' | 'pandal' | 'festival';
export type ShopType = ShopKind | AlwaysOpenKind;

interface Hours {
  open: number;
  close: number;
  /** Sunday hours; null = same as weekdays. */
  sun: [number, number] | null;
}

export const HOURS: Record<ShopKind, Hours> = {
  tea: { open: 5, close: 22, sun: [5.5, 21] },
  sweets: { open: 7, close: 22, sun: [8, 21] },
  pharmacy: { open: 8, close: 23, sun: [9, 21] },
  cafe: { open: 9, close: 22, sun: [10, 21] },
  books: { open: 10, close: 20, sun: [11, 15] },
  textile: { open: 10, close: 21, sun: [11, 18] },
  hardware: { open: 9, close: 20, sun: [9, 14] },
  fruit: { open: 6, close: 21, sun: [6, 19] },
  general: { open: 7, close: 22, sun: [8, 20] },
};

export const SHOP_KINDS = Object.keys(HOURS) as ShopKind[];

const ALWAYS_OPEN = new Set<string>(['worship', 'pandal', 'festival']);

/** Extra hours shops stay open during a festival (Puja nights run late). */
export const FESTIVAL_EXTENSION = 2;

/** Weekday (0 = Sunday .. 6 = Saturday) of a game date. The game year has 365 days. */
export function weekdayOf(year: number, dayOfYear: number): number {
  // 1 Jan 2026 is a Thursday (4); each 365-day year shifts the weekday by one.
  const w = (4 + (year - 2026) + (dayOfYear - 1)) % 7;
  return (w + 7) % 7;
}

/** Is a shop of this type open at this hour (0..24) on this weekday (0 = Sunday)? */
export function isOpen(hour: number, weekday: number, shop: ShopType, festival = false): boolean {
  if (ALWAYS_OPEN.has(shop)) return true;
  const h = ((hour % 24) + 24) % 24;
  const spec = HOURS[shop as ShopKind];
  const [open, baseClose] = weekday === 0 && spec.sun ? spec.sun : [spec.open, spec.close];
  const close = Math.min(24, baseClose + (festival ? FESTIVAL_EXTENSION : 0));
  return h >= open && h < close;
}

/** Share (0..1) of ordinary shop types that are open: drives the shared shop material. */
export function openFraction(hour: number, weekday: number, festival = false): number {
  let n = 0;
  for (const k of SHOP_KINDS) if (isOpen(hour, weekday, k, festival)) n++;
  return n / SHOP_KINDS.length;
}
