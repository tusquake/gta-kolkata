/**
 * CR01 Emotes (pure): the emote table, the arm/torso pose of each emote at a given time, and the
 * rules for which nearby pedestrians react (a few wave or namaste back). CharacterModel.playEmote
 * applies `emotePose`; the hub in people/styleHub.ts runs the wheel and the reactions.
 * Rotation convention of the rig: a negative shoulder x lifts the arm forward and up, a positive
 * z swings the right arm out (negative for the left), a negative elbow x bends the forearm up.
 */

/** Emotes in the wheel (keys 1-4) plus a few that street performers and tea-drinkers use. */
export type EmoteName = 'wave' | 'namaste' | 'dance' | 'shrug' | 'drum' | 'sing' | 'mime' | 'sip';

export interface EmoteDef {
  id: EmoteName;
  bn: string;
  en: string;
  /** Seconds the emote lasts when played once. */
  seconds: number;
}

export const WHEEL_EMOTES: readonly EmoteDef[] = [
  { id: 'wave', bn: 'হাত নাড়ো', en: 'Wave', seconds: 2.4 },
  { id: 'namaste', bn: 'নমস্কার', en: 'Namaste', seconds: 2.2 },
  { id: 'dance', bn: 'নাচো', en: 'Dance', seconds: 6 },
  { id: 'shrug', bn: 'কাঁধ ঝাঁকাও', en: 'Shrug', seconds: 1.8 },
];

export const EMOTE_SECONDS: Readonly<Record<EmoteName, number>> = {
  wave: 2.4,
  namaste: 2.2,
  dance: 6,
  shrug: 1.8,
  drum: Infinity,
  sing: Infinity,
  mime: Infinity,
  sip: 2.6,
};

/** The emote for wheel key 1..4 (null for any other number). */
export function emoteForKey(n: number): EmoteDef | null {
  return WHEEL_EMOTES[n - 1] ?? null;
}

/** Joint targets of one emote moment. Angles in radians, `bob` is a vertical offset in metres. */
export interface EmotePose {
  shoulderLx: number;
  shoulderLz: number;
  shoulderRx: number;
  shoulderRz: number;
  elbowL: number;
  elbowR: number;
  torsoX: number;
  torsoY: number;
  headX: number;
  headZ: number;
  bob: number;
}

const NEUTRAL: EmotePose = {
  shoulderLx: 0,
  shoulderLz: -0.04,
  shoulderRx: 0,
  shoulderRz: 0.04,
  elbowL: -0.12,
  elbowR: -0.12,
  torsoX: 0,
  torsoY: 0,
  headX: 0,
  headZ: 0,
  bob: 0,
};

const mix = (a: EmotePose, b: EmotePose, k: number): EmotePose => {
  const out = { ...a };
  for (const key of Object.keys(a) as (keyof EmotePose)[])
    out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
};

/** The full-strength pose at time t (before blending in and out). */
function target(name: EmoteName, t: number): EmotePose {
  const p: EmotePose = { ...NEUTRAL };
  switch (name) {
    case 'wave':
      p.shoulderRx = -2.3;
      p.shoulderRz = 0.45;
      p.elbowR = -0.5 + Math.sin(t * 11) * 0.45;
      p.headZ = -0.08;
      break;
    case 'namaste':
      p.shoulderLx = p.shoulderRx = -0.85;
      p.shoulderLz = 0.32;
      p.shoulderRz = -0.32;
      p.elbowL = p.elbowR = -1.95;
      p.torsoX = 0.16 + Math.sin(Math.min(1, t / 0.6) * Math.PI) * 0.06;
      p.headX = 0.25;
      break;
    case 'dance': {
      const s = Math.sin(t * 7);
      p.shoulderLx = -2.2 + s * 0.65;
      p.shoulderRx = -2.2 - s * 0.65;
      p.shoulderLz = -0.55;
      p.shoulderRz = 0.55;
      p.elbowL = p.elbowR = -0.55;
      p.torsoY = Math.sin(t * 3.5) * 0.32;
      p.torsoX = 0.05;
      p.headZ = Math.sin(t * 3.5) * 0.16;
      p.bob = Math.abs(s) * 0.07;
      break;
    }
    case 'shrug':
      p.shoulderLx = p.shoulderRx = -0.35;
      p.shoulderLz = -0.62;
      p.shoulderRz = 0.62;
      p.elbowL = p.elbowR = -1.25;
      p.headZ = 0.16;
      p.torsoX = -0.04;
      break;
    case 'drum': {
      const s = Math.sin(t * 9);
      p.shoulderLx = -0.9 + s * 0.35;
      p.shoulderRx = -0.9 - s * 0.35;
      p.elbowL = -1.3 + s * 0.3;
      p.elbowR = -1.3 - s * 0.3;
      p.torsoY = Math.sin(t * 4.5) * 0.12;
      p.bob = Math.abs(Math.sin(t * 4.5)) * 0.03;
      break;
    }
    case 'sing':
      p.shoulderLx = -1.0;
      p.shoulderLz = -0.15;
      p.elbowL = -1.5;
      p.shoulderRx = -2.0 + Math.sin(t * 2) * 0.25;
      p.shoulderRz = 0.35;
      p.elbowR = -0.4;
      p.torsoX = -0.08;
      p.headX = -0.12;
      p.headZ = Math.sin(t * 1.6) * 0.12;
      break;
    case 'mime': {
      // Pushes against an invisible wall, then pulls an invisible rope.
      const s = Math.sin(t * 2.2);
      p.shoulderLx = p.shoulderRx = -1.35;
      p.shoulderLz = -0.12;
      p.shoulderRz = 0.12;
      p.elbowL = p.elbowR = -0.35 - Math.max(0, s) * 0.9;
      p.torsoX = 0.14 * s;
      p.headZ = Math.sin(t * 1.1) * 0.1;
      break;
    }
    case 'sip': {
      const lift = Math.sin(Math.min(1, t / 2.6) * Math.PI);
      p.shoulderRx = -0.5 - lift * 0.5;
      p.elbowR = -0.9 - lift * 1.1;
      p.headX = -0.1 * lift;
      break;
    }
  }
  return p;
}

/**
 * The pose of `name` after `t` seconds, eased in and out over 0.25 s, or null once a finite emote
 * has run its course (looping emotes such as the busker poses never end by themselves).
 */
export function emotePose(name: EmoteName, t: number): EmotePose | null {
  const dur = EMOTE_SECONDS[name];
  if (t >= dur) return null;
  const k = Math.max(0, Math.min(1, t / 0.25, (dur - t) / 0.25));
  return mix(NEUTRAL, target(name, t), k);
}

// ---- how pedestrians answer -------------------------------------------------------------------

export interface Bystander {
  id: string;
  /** Distance to the player in metres. */
  distance: number;
  /** True while knocked down, fleeing or otherwise busy. */
  busy?: boolean;
}

export interface Reaction {
  id: string;
  emote: EmoteName;
}

/** What a friendly pedestrian does back, or null for no reaction. */
export function replyTo(emote: EmoteName): EmoteName | null {
  if (emote === 'wave') return 'wave';
  if (emote === 'namaste') return 'namaste';
  if (emote === 'dance') return 'wave';
  return null;
}

export const REACT_RADIUS = 9;
export const MAX_REACTORS = 3;

/**
 * Picks up to three pedestrians within 9 m who answer the emote. Closer people are likelier to
 * (80% at your feet down to 35% at the edge), the busy never do, and shrugs get no reply.
 */
export function pickReactors(
  emote: EmoteName,
  near: readonly Bystander[],
  rng: () => number = Math.random,
): Reaction[] {
  const reply = replyTo(emote);
  if (!reply) return [];
  const out: Reaction[] = [];
  const sorted = [...near].sort((a, b) => a.distance - b.distance);
  for (const b of sorted) {
    if (out.length >= MAX_REACTORS) break;
    if (b.busy || b.distance > REACT_RADIUS) continue;
    const chance = 0.8 - (b.distance / REACT_RADIUS) * 0.45;
    if (rng() < chance) out.push({ id: b.id, emote: reply });
  }
  return out;
}
