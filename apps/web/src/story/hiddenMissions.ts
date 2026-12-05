import { registerMissionName } from '../i18n/missionNames';
import { gather, go, stay } from '../missions/build';
import type { MissionDef } from '../missions/runner';
import { plazaOf, type Pos } from '../missions/sites';
import {
  KEY_PREFIX,
  defaultKV,
  isRec,
  loadJson,
  saveJson,
  type Bi,
  type KV,
} from '../progress/store';

/**
 * Hidden side missions (S08). They are missions like any other (they live in the catalog and the
 * runner) but stay out of the mission list and off the map until the player discovers them:
 * stumbling on a secret spot, reading a signboard (E), or talking (X) to a particular person who
 * is only about at a particular hour. The log shows "???" until then. Light and friendly.
 */
export const HIDDEN_KEY = `${KEY_PREFIX}hidden`;
export type DiscoverKind = 'reach' | 'read' | 'talk';
export type PlayerAction = 'none' | 'interact' | 'talk';

export interface HiddenSpec {
  missionId: string;
  kind: DiscoverKind;
  at: Pos;
  /** Reach radius (metres). */
  radius: number;
  /** [from, to) clock hours; wraps midnight when from > to. Absent = any time. */
  hours?: readonly [number, number];
  /** A riddle for the "???" entry in the log. */
  hint: string;
  found: Bi;
  /** The signboard text ('read') or a short line from the person ('talk'). */
  text?: Bi;
  /** For 'talk': the person's outfit. */
  look?: { kurta: number; skin: number; trousers: number; child?: boolean };
}

const PAL = {
  chai: plazaOf('gariahat-crossing', 24, 14),
  sign: plazaOf('presidency-senate-house', 26, 10),
  pigeon: plazaOf('victoria-memorial', -18, 8),
  ghat: plazaOf('mullick-ghat', 14, 10),
  kid: plazaOf('nandan', -16, 8),
};

export const HIDDEN_SPECS: readonly HiddenSpec[] = [
  {
    missionId: 'hidden-cha-recipe',
    kind: 'reach',
    at: PAL.chai,
    radius: 4,
    hint: 'Somewhere behind a busy chai corner, a back lane smells of ginger and cardamom.',
    found: { bn: 'গোপন গলি!', en: 'A secret back lane: the chai-wallah’s family recipe' },
  },
  {
    missionId: 'hidden-signboard',
    kind: 'read',
    at: PAL.sign,
    radius: 3.5,
    hint: 'A faded signboard near the book lanes has more to say than it first seems.',
    found: { bn: 'পুরনো সাইনবোর্ড', en: 'You read an old signboard' },
    text: {
      bn: '“১৯২৩ থেকে: পুরনো বই কেনা-বেচা। চা-ও পাওয়া যায়।”',
      en: '“Since 1923: old books bought and sold. Tea also available.”',
    },
  },
  {
    missionId: 'hidden-pigeon-dadu',
    kind: 'talk',
    at: PAL.pigeon,
    radius: 3.5,
    hours: [5, 8],
    hint: 'At first light, an old man on the Maidan edge keeps company with the pigeons.',
    found: { bn: 'পায়রাওয়ালা দাদু', en: 'Pigeon Dadu has a favour to ask' },
    text: { bn: 'আয় রে, দানা ছড়াতে হাত লাগা।', en: 'Come, lend a hand scattering the grain.' },
    look: { kurta: 0xe8e2d0, skin: 0x9c6540, trousers: 0xf0ebdd },
  },
  {
    missionId: 'hidden-ghat-bansuri',
    kind: 'reach',
    at: PAL.ghat,
    radius: 4,
    hours: [21, 4],
    hint: 'Late at night, by the river steps, a flute drifts over the water.',
    found: { bn: 'ঘাটে বাঁশির সুর', en: 'You follow a bansuri melody down to the ghat' },
  },
  {
    missionId: 'hidden-lost-ghuri',
    kind: 'talk',
    at: PAL.kid,
    radius: 3.5,
    hours: [15, 18],
    hint: 'Some evenings a child near the cinema lawns is looking up at an empty sky.',
    found: { bn: 'হারানো ঘুড়ি', en: 'A little one has lost a kite' },
    text: { bn: 'দাদা, আমার ঘুড়িটা কেটে গেছে!', en: 'Brother, my kite got cut loose!' },
    look: { kurta: 0xf2c14e, skin: 0xb87c52, trousers: 0x2b2b33, child: true },
  },
];

const n = (p: Pos, dx: number, dz: number): Pos => ({ x: p.x + dx, z: p.z + dz });

export const HIDDEN_MISSIONS: MissionDef[] = [
  {
    id: 'hidden-cha-recipe',
    title: 'The Secret Chai Recipe',
    titleBn: 'গোপন চায়ের রেসিপি',
    blurb: 'The old chai-wallah’s family keeps a recipe secret. Gather the spices for him.',
    category: 'hidden',
    start: n(PAL.chai, 0, 3),
    reward: 220,
    steps: [
      gather(
        'spices',
        'Collect cardamom, ginger and tulsi from the lane',
        [n(PAL.chai, 10, 4), n(PAL.chai, 18, -2), n(PAL.chai, 8, -10)],
        { radius: 3.5 },
      ),
      go('return', 'Bring them back to the chai corner', n(PAL.chai, 0, 3), { r: 6 }),
    ],
  },
  {
    id: 'hidden-signboard',
    title: 'The Faded Signboard',
    titleBn: 'পুরনো সাইনবোর্ড',
    blurb: 'The sign mentions a shop that still sells tea. Find the Coffee House for a clue.',
    category: 'hidden',
    start: n(PAL.sign, 0, 3),
    reward: 240,
    steps: [
      go(
        'coffee',
        'Follow the signboard’s hint to the Coffee House',
        plazaOf('coffee-house', 0, 6),
        { r: 12 },
      ),
      stay('sit', 'Sit and soak in the adda for a while', plazaOf('coffee-house', 0, 6), 6, {
        r: 12,
      }),
    ],
  },
  {
    id: 'hidden-pigeon-dadu',
    title: 'Pigeon Dadu’s Grain',
    titleBn: 'পায়রাওয়ালা দাদুর দানা',
    blurb: 'Help the old man feed the morning pigeons.',
    category: 'hidden',
    start: n(PAL.pigeon, 0, 3),
    reward: 180,
    steps: [
      gather(
        'grain',
        'Scatter grain at the three feeding spots',
        [n(PAL.pigeon, 8, 6), n(PAL.pigeon, -8, 8), n(PAL.pigeon, 0, 14)],
        { radius: 3.5 },
      ),
      stay('watch', 'Watch the pigeons rise together', PAL.pigeon, 6, { r: 12 }),
    ],
  },
  {
    id: 'hidden-ghat-bansuri',
    title: 'The Midnight Bansuri',
    titleBn: 'মাঝরাতের বাঁশি',
    blurb: 'Listen to the flute-player at the ghat, then walk to Princep Ghat as the river hushes.',
    category: 'hidden',
    start: n(PAL.ghat, 0, 3),
    reward: 260,
    steps: [
      stay('listen', 'Stay at the ghat and listen', PAL.ghat, 8, { r: 8 }),
      go('walk', 'Stroll to Princep Ghat', plazaOf('princep-ghat', 0, 8), { r: 14 }),
    ],
  },
  {
    id: 'hidden-lost-ghuri',
    title: 'The Lost Ghuri',
    titleBn: 'হারানো ঘুড়ি',
    blurb: 'A cut kite is somewhere on the lawns. Find the pieces for a very small customer.',
    category: 'hidden',
    start: n(PAL.kid, 0, 3),
    reward: 200,
    steps: [
      gather(
        'kite',
        'Find the kite, its string and its tail',
        [n(PAL.kid, 12, 10), n(PAL.kid, -10, 14), n(PAL.kid, 4, 22)],
        { radius: 3.5 },
      ),
      go('back', 'Bring them back to the child', n(PAL.kid, 0, 3), { r: 6 }),
    ],
  },
];

const NAMES: Record<string, [string, string]> = {
  'hidden-cha-recipe': ['গোপন চায়ের রেসিপি', 'Gopon chayer recipe'],
  'hidden-signboard': ['পুরনো সাইনবোর্ড', 'Purono signboard'],
  'hidden-pigeon-dadu': ['পায়রাওয়ালা দাদুর দানা', 'Payrawala dadur dana'],
  'hidden-ghat-bansuri': ['মাঝরাতের বাঁশি', 'Majhrater banshi'],
  'hidden-lost-ghuri': ['হারানো ঘুড়ি', 'Harano ghuri'],
};
for (const m of HIDDEN_MISSIONS) {
  const nm = NAMES[m.id]!;
  registerMissionName(m.id, { bengali: nm[0], romanised: nm[1], english: m.title });
}

/** Is `hour` inside [from, to)? Handles windows that wrap midnight. */
export function inHours(hour: number, hours?: readonly [number, number]): boolean {
  if (!hours) return true;
  const [a, b] = hours;
  const h = ((hour % 24) + 24) % 24;
  return a <= b ? h >= a && h < b : h >= a || h < b;
}

export const HIDDEN_IDS: readonly string[] = HIDDEN_SPECS.map((s) => s.missionId);

/** Which hidden missions the player has found. */
export class HiddenTracker {
  private readonly found = new Set<string>();

  constructor(private readonly kv: KV | null = defaultKV()) {
    const raw = loadJson(kv, HIDDEN_KEY);
    if (isRec(raw) && Array.isArray(raw.found))
      for (const id of raw.found)
        if (typeof id === 'string' && HIDDEN_IDS.includes(id)) this.found.add(id);
  }

  isHidden(missionId: string): boolean {
    return HIDDEN_IDS.includes(missionId) && !this.found.has(missionId);
  }

  isFound(missionId: string): boolean {
    return this.found.has(missionId);
  }

  get foundCount(): number {
    return this.found.size;
  }

  spec(missionId: string): HiddenSpec | undefined {
    return HIDDEN_SPECS.find((s) => s.missionId === missionId);
  }

  /** The conditions are met right now for this undiscovered spec. */
  private met(s: HiddenSpec, pos: Pos, hour: number, action: PlayerAction): boolean {
    if (this.found.has(s.missionId)) return false;
    if (Math.hypot(pos.x - s.at.x, pos.z - s.at.z) > s.radius) return false;
    if (!inHours(hour, s.hours)) return false;
    if (s.kind === 'reach') return true;
    return s.kind === 'read' ? action === 'interact' : action === 'talk';
  }

  /** Tests every undiscovered spec; returns those found by this check (and remembers them). */
  check(pos: Pos, hour: number, action: PlayerAction = 'none'): HiddenSpec[] {
    const out: HiddenSpec[] = [];
    for (const s of HIDDEN_SPECS)
      if (this.met(s, pos, hour, action)) {
        this.found.add(s.missionId);
        out.push(s);
      }
    if (out.length) this.flush();
    return out;
  }

  /** A prompt for an interactable discovery right here ("E · read"), or ''. */
  prompt(pos: Pos, hour: number): string {
    for (const s of HIDDEN_SPECS) {
      if (this.found.has(s.missionId) || s.kind === 'reach') continue;
      if (Math.hypot(pos.x - s.at.x, pos.z - s.at.z) > s.radius || !inHours(hour, s.hours))
        continue;
      return s.kind === 'read' ? 'E · পড়ো (Read the signboard)' : 'X · কথা বলো (Talk)';
    }
    return '';
  }

  reset(): void {
    this.found.clear();
    this.flush();
  }

  flush(): void {
    saveJson(this.kv, HIDDEN_KEY, { found: [...this.found] });
  }
}
