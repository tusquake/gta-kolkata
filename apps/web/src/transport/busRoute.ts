/**
 * TR01: bus stops, fares and the passenger journey (pure logic).
 * The bus itself is the ordinary traffic bus; the ride state here only tracks which stops have
 * been passed so the conductor can call them out and charge a fare when you get off.
 */

/** A place name in the three scripts the game uses. */
export interface PlaceName {
  bn: string;
  bnRoman: string;
  hi: string;
  hiRoman: string;
  en: string;
}

export interface BusStopDef {
  id: string;
  name: PlaceName;
  /** Route id (npc/routes.ts), edge index and the fraction along that edge. */
  route: string;
  edge: number;
  t: number;
}

const name = (bn: string, bnRoman: string, hi: string, hiRoman: string, en: string): PlaceName => ({
  bn,
  bnRoman,
  hi,
  hiRoman,
  en,
});

/** Six stops along the avenues (edges 14 m wide), clear of the zebra crossings. */
export const BUS_STOP_DEFS: readonly BusStopDef[] = [
  {
    id: 'bs-strand-n1',
    name: name('বন্দর মোড়', 'Bandar Mor', 'बंदर मोड़', 'Bandar Mod', 'Bandar Mor (Strand North)'),
    route: 'east-north',
    edge: 3,
    t: 0.15,
  },
  {
    id: 'bs-strand-n2',
    name: name('স্ট্র্যান্ড ঘাট', 'Strand Ghat', 'स्ट्रैंड घाट', 'Strand Ghat', 'Strand Ghat Stop'),
    route: 'east-north',
    edge: 3,
    t: 0.8,
  },
  {
    id: 'bs-bose',
    name: name('বোস রোড', 'Bose Road', 'बोस रोड', 'Bose Road', 'Bose Road Stop'),
    route: 'east-south',
    edge: 1,
    t: 0.75,
  },
  {
    id: 'bs-strand-s',
    name: name(
      'দক্ষিণ স্ট্র্যান্ড',
      'Dokkhin Strand',
      'दक्षिण स्ट्रैंड',
      'Dakshin Strand',
      'Strand South',
    ),
    route: 'east-south',
    edge: 3,
    t: 0.8,
  },
  {
    id: 'bs-gt-n',
    name: name('জিটি রোড', 'GT Road', 'जीटी रोड', 'GT Road', 'GT Road Stop'),
    route: 'west-north',
    edge: 0,
    t: 0.15,
  },
  {
    id: 'bs-howrah',
    name: name('হাওড়া মোড়', 'Howrah Mor', 'हावड़ा मोड़', 'Hawra Mod', 'Howrah Mor'),
    route: 'west-north',
    edge: 1,
    t: 0.85,
  },
];

export const FARE_MIN = 10;
export const FARE_MAX = 25;

/** Fare in rupees for riding `stops` stops: Rs10 for the first, +Rs5 each, capped at Rs25. */
export function busFare(stops: number): number {
  const n = Math.max(1, Math.floor(stops));
  return Math.min(FARE_MAX, FARE_MIN + (n - 1) * 5);
}

/** Crowded buses (rush hour) mean standing; otherwise you get a seat. */
export function isStanding(hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return (h >= 8 && h < 11) || (h >= 17 && h < 20);
}

/** Camera eye height (m above the bus floor) and sway amplitude for seated / standing riders. */
export function riderView(standing: boolean): { eye: number; sway: number } {
  return standing ? { eye: 2.05, sway: 0.05 } : { eye: 1.6, sway: 0.02 };
}

export interface BusRideEvent {
  kind: 'arrive' | 'depart' | 'approach';
  /** Index into the ride's stop list. */
  stop: number;
}

/** A passenger journey: counts the stops passed and tells when the conductor should speak. */
export class BusRide {
  stopsRidden = 0;
  /** Stop the bus is standing at (stop id index), or -1 while moving. */
  private at: number;
  private approachCalled = -1;
  /** Money the conductor could actually collect (set on alighting). */
  paid = 0;

  constructor(boardedAt: number) {
    this.at = boardedAt;
  }

  get standingAt(): number {
    return this.at;
  }

  /** Fare owed right now (the minimum fare applies the moment you board). */
  get fare(): number {
    return busFare(Math.max(1, this.stopsRidden));
  }

  /**
   * Feed the bus state each frame: `atStop` is the stop it is standing at (dwelling) or -1,
   * `next` the stop it is heading for and `toNext` the metres still to go. Returns what the
   * conductor should announce.
   */
  update(atStop: number, next: number, toNext: number): BusRideEvent | null {
    if (atStop >= 0 && this.at < 0) {
      this.at = atStop;
      this.stopsRidden++;
      this.approachCalled = -1;
      return { kind: 'arrive', stop: atStop };
    }
    if (atStop < 0 && this.at >= 0) {
      const from = this.at;
      this.at = -1;
      return { kind: 'depart', stop: from };
    }
    if (atStop < 0 && next >= 0 && toNext >= 0 && toNext < 45 && this.approachCalled !== next) {
      this.approachCalled = next;
      return { kind: 'approach', stop: next };
    }
    return null;
  }

  /** The fare actually collected from a purse of `money`. */
  collect(money: number): number {
    this.paid = Math.max(0, Math.min(this.fare, Math.floor(money)));
    return this.paid;
  }
}
