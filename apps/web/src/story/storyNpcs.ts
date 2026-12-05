import * as THREE from 'three';
import { CharacterModel, type Look } from '../characters/characterModel';
import { plazaOf, type Pos } from '../missions/sites';
import { BENGALI_FONT } from '../ui/fonts';
import { NPC_IDS, chapterInfo, type StoryNpcId } from './chapters';
import { NIGHT_NPCS, NIGHT_NPC_IDS } from './nightCity';
import { STORY_HOME } from './story';

export { NPC_IDS };
export type { StoryNpcId };

/** A story character. All original; none is based on a real person. */
export interface StoryNpc {
  id: StoryNpcId;
  bengali: string;
  english: string;
  role: string;
  /** Speaker id in dialogues.json (chat contexts are `chat-<speaker>`). */
  speaker: string;
  /** Outfit colours. */
  kurta: number;
  skin: number;
  trousers: number;
  /** Where the character stands (derived from a landmark, with safe fallbacks). */
  home: Pos;
  /** Facing (heading: forward = (sin h, 0, cos h)). */
  yaw: number;
}

const at = (p: Pos, dx: number, dz: number): Pos => ({ x: p.x + dx, z: p.z + dz });

const ARC1_NPCS: readonly StoryNpc[] = [
  {
    id: 'thakuma',
    bengali: 'ঠাকুমা',
    english: 'Thakuma',
    role: 'Grandmother',
    speaker: 'thakuma',
    kurta: 0xf2efe6,
    skin: 0xc99568,
    trousers: 0xf2efe6,
    home: at(STORY_HOME, 0, -4),
    yaw: 0,
  },
  {
    id: 'pishi',
    bengali: 'পিসি',
    english: 'Pishi',
    role: 'Aunt',
    speaker: 'pishi',
    kurta: 0xb5483a,
    skin: 0xb87c52,
    trousers: 0xb5483a,
    home: at(STORY_HOME, 5, -2),
    yaw: -0.5,
  },
  {
    id: 'taxi-dada',
    bengali: 'ট্যাক্সিওয়ালা দাদা',
    english: 'Dada the Taxi Driver',
    role: 'Taxi driver',
    speaker: 'taxi-dada',
    kurta: 0xd9a441,
    skin: 0x9c6540,
    trousers: 0x2b2b33,
    home: plazaOf('sealdah-station', 12, 8),
    yaw: 0.4,
  },
  {
    id: 'chawala-kaku',
    bengali: 'চা-ওয়ালা কাকু',
    english: 'Cha-wala Kaku',
    role: 'Tea seller',
    speaker: 'chawala-kaku',
    kurta: 0xe8e2d0,
    skin: 0x7a4e30,
    trousers: 0x6b5a45,
    home: plazaOf('gariahat-crossing', -14, 6),
    yaw: 0.3,
  },
  {
    id: 'tram-conductor',
    bengali: 'ট্রামের কন্ডাক্টর',
    english: 'The Tram Conductor',
    role: 'Tram conductor',
    speaker: 'tram-conductor',
    kurta: 0x3a5f9e,
    skin: 0xb87c52,
    trousers: 0x2b2b33,
    home: plazaOf('writers-building', 14, 8),
    yaw: -0.3,
  },
  {
    id: 'college-friend',
    bengali: 'কলেজের বন্ধু',
    english: 'College Friend',
    role: 'Old friend',
    speaker: 'college-friend',
    kurta: 0x6a4c93,
    skin: 0xc99568,
    trousers: 0x2b2b33,
    home: plazaOf('coffee-house', 8, 6),
    yaw: -0.2,
  },
  {
    id: 'idol-maker',
    bengali: 'কুমারটুলির মূর্তিকার',
    english: 'The Idol Maker',
    role: 'Kumartuli artisan',
    speaker: 'idol-maker',
    kurta: 0xcf6a87,
    skin: 0x9c6540,
    trousers: 0xe8e2d0,
    home: plazaOf('kumartuli', -8, 6),
    yaw: 0.2,
  },
  {
    id: 'bookseller',
    bengali: 'কলেজ স্ট্রিটের বইওয়ালা',
    english: 'The College Street Bookseller',
    role: 'Bookseller',
    speaker: 'bookseller',
    kurta: 0x5a7d3a,
    skin: 0xb87c52,
    trousers: 0x6b5a45,
    home: plazaOf('presidency-senate-house', -16, 8),
    yaw: 0.1,
  },
];

/** Raater Shohor (arc 2) characters, shown only while their night chapter is current. */
const NIGHT_STORY_NPCS: StoryNpc[] = NIGHT_NPCS.map((n) => ({
  id: n.id as StoryNpcId,
  bengali: n.bengali,
  english: n.english,
  role: n.role,
  speaker: n.speaker,
  kurta: n.kurta,
  skin: n.skin,
  trousers: n.trousers,
  home: n.home,
  yaw: n.yaw,
}));
export const STORY_NPCS: readonly StoryNpc[] = [...ARC1_NPCS, ...NIGHT_STORY_NPCS];

export const isNightNpc = (id: string): boolean => NIGHT_NPC_IDS.includes(id);

export const npcById = (id: string): StoryNpc | undefined => STORY_NPCS.find((n) => n.id === id);

/** Speakers that have `chat-<speaker>` lines in dialogues.json. */
export const SPEAKERS_WITH_CHAT: readonly string[] = [
  'thakuma',
  'pishi',
  'taxi-dada',
  'chawala-kaku',
  'college-friend',
  'idol-maker',
  'bookseller',
  ...NIGHT_NPC_IDS,
];
/** Generic context used when a speaker has no chat lines of their own. */
export const FALLBACK_CONTEXT = 'player-near-npc';

/** Name-label sprite (canvas texture, Bengali font). Returns null without a DOM (tests, SSR). */
function makeLabel(npc: StoryNpc): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = 'rgba(30,18,10,0.72)';
  g.beginPath();
  g.roundRect?.(4, 4, 376, 88, 18);
  g.fill();
  g.textAlign = 'center';
  g.fillStyle = '#ffe9b8';
  g.font = `700 34px ${BENGALI_FONT}`;
  g.fillText(npc.bengali, 192, 44, 360);
  g.fillStyle = '#f2d9a8';
  g.font = `400 22px ${BENGALI_FONT}`;
  g.fillText(npc.english, 192, 78, 360);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
  );
  sprite.scale.set(2.8, 0.7, 1);
  sprite.position.y = 2.35;
  return sprite;
}

interface Figure {
  npc: StoryNpc;
  model: CharacterModel;
  shown: boolean;
  x: number;
  z: number;
  /** Seconds until this character may greet the player again. */
  greetCooldown: number;
  /** True once they have reached the player on this visit. */
  arrived: boolean;
}

export const APPROACH_RANGE = 30; // starts walking over when the player is this close
export const GIVE_UP_RANGE = 42; // walks back home beyond this
export const STOP_DISTANCE = 2.3; // stands this far from the player
const WALK = 2.6;
const MAX_FROM_HOME = 40;

/**
 * Visible story characters. Not wired into the game: add `npcs.group` to the scene and call
 * `update(dt)` each frame. `setChapter(id)` shows only that chapter's characters.
 */
/** How each story character looks (the original cast, drawn so you can tell them apart at a glance). */
const STORY_LOOKS: Record<string, Partial<Look>> = {
  thakuma: {
    style: 'saree',
    top: 0xf4efe0,
    accent: 0xc4162a,
    hair: 'bun',
    hairColor: 0x9c9c9c,
    female: true,
    height: 0.9,
    build: 1,
  },
  pishi: {
    style: 'saree',
    top: 0x1f6f8b,
    accent: 0xe0a31a,
    hair: 'bun',
    female: true,
    height: 0.95,
    accessory: 'bag',
  },
  'taxi-dada': {
    style: 'shirt',
    top: 0xe8e2d0,
    bottom: 0x2b2b33,
    hair: 'cap',
    beard: false,
    build: 1.15,
  },
  'chawala-kaku': {
    style: 'lungi',
    top: 0xb5483a,
    accent: 0x2e7d32,
    hair: 'short',
    hairColor: 0x6a6a6a,
    beard: true,
    build: 1.1,
  },
  'tram-conductor': {
    style: 'shirt',
    top: 0x7a8794,
    bottom: 0x3a4660,
    hair: 'cap',
    accessory: 'bag',
  },
  'college-friend': {
    style: 'tshirt',
    top: 0xcf6a87,
    bottom: 0x3a5f9e,
    hair: 'long',
    female: true,
    height: 0.96,
    accessory: 'bag',
  },
  'idol-maker': { style: 'dhuti', top: 0xf1ecdc, hair: 'bald', beard: true, build: 1.05 },
  bookseller: {
    style: 'kurta',
    top: 0x5a7d3a,
    bottom: 0xf0ebdd,
    hair: 'short',
    hairColor: 0x8a8a8a,
    beard: true,
    accessory: 'newspaper',
  },
};

export class StoryNpcs {
  readonly group = new THREE.Group();
  private readonly figures = new Map<string, Figure>();
  private master = true;
  private chapter: string | null = null;
  private nightChapter: string | null = null;

  constructor(private readonly npcs: readonly StoryNpc[] = STORY_NPCS) {
    this.group.name = 'story-npcs';
    for (const npc of npcs) {
      const night = NIGHT_NPCS.find((n) => n.id === npc.id);
      const model = new CharacterModel(
        npc.kurta,
        npc.skin,
        npc.trousers,
        STORY_LOOKS[npc.id] ?? night?.look,
      );
      model.setDetail(true);
      model.root.position.set(npc.home.x, 0, npc.home.z);
      model.root.rotation.y = npc.yaw;
      const label = makeLabel(npc);
      if (label) model.root.add(label);
      this.group.add(model.root);
      this.figures.set(npc.id, {
        npc,
        model,
        shown: !night,
        x: npc.home.x,
        z: npc.home.z,
        greetCooldown: 0,
        arrived: false,
      });
    }
    this.refresh();
  }

  /** Master toggle for every story character (e.g. off when story mode is disabled). */
  get visible(): boolean {
    return this.master;
  }
  set visible(v: boolean) {
    this.master = v;
    this.refresh();
  }

  /** Show only the characters of this chapter (null shows all). */
  setChapter(chapterId: string | null): void {
    this.chapter = chapterId;
    const info = chapterId ? chapterInfo(chapterId) : null;
    for (const f of this.figures.values())
      if (!isNightNpc(f.npc.id)) f.shown = !info || info.npcs.includes(f.npc.id);
    this.refresh();
  }

  /**
   * Raater Shohor: show the arc-2 characters of this night chapter (`'all'` shows every one,
   * null hides them all).
   */
  setNightChapter(chapterId: string | null): void {
    this.nightChapter = chapterId;
    for (const f of this.figures.values()) {
      const night = NIGHT_NPCS.find((n) => n.id === f.npc.id);
      if (night)
        f.shown = chapterId === 'all' || (!!chapterId && night.chapters.includes(chapterId));
    }
    this.refresh();
  }

  get currentNightChapter(): string | null {
    return this.nightChapter;
  }

  /** Per-character override. */
  setShown(id: string, shown: boolean): void {
    const f = this.figures.get(id);
    if (f) {
      f.shown = shown;
      this.refresh();
    }
  }

  isShown(id: string): boolean {
    const f = this.figures.get(id);
    return !!f && f.shown && this.master;
  }

  get currentChapter(): string | null {
    return this.chapter;
  }

  private refresh(): void {
    this.group.visible = this.master;
    for (const f of this.figures.values()) f.model.root.visible = f.shown;
  }

  /** Characters currently shown. */
  shownNpcs(): StoryNpc[] {
    return this.npcs.filter((n) => this.isShown(n.id));
  }

  /** Nearest visible character within `radius` of the position, or null. */
  nearest(pos: Pos, radius: number): StoryNpc | null {
    let best: StoryNpc | null = null;
    let bestD = radius;
    for (const n of this.shownNpcs()) {
      const f = this.figures.get(n.id)!;
      const d = Math.hypot(f.x - pos.x, f.z - pos.z);
      if (d <= bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  /**
   * Dialogue contexts to say when talking to `id` (pick lines with the dialogue picker). Empty
   * when the character is not around in the given chapter. Characters without chat lines of their
   * own fall back to the generic `player-near-npc` context.
   */
  talkLines(id: string, chapterId?: string): string[] {
    const npc = this.npcs.find((n) => n.id === id);
    if (!npc) return [];
    if (isNightNpc(npc.id)) {
      if (!this.isShown(npc.id)) return [];
    } else if (chapterId) {
      const info = chapterInfo(chapterId);
      if (info && !info.npcs.includes(npc.id)) return [];
    }
    return SPEAKERS_WITH_CHAT.includes(npc.speaker)
      ? [`chat-${npc.speaker}`]
      : [FALLBACK_CONTEXT, `chat-${npc.speaker}`];
  }

  /** Where a character currently stands (they walk over to the player). */
  positionOf(id: string): Pos | null {
    const f = this.figures.get(id);
    return f ? { x: f.x, z: f.z } : null;
  }

  /**
   * Walks nearby characters over to the player, turns them to face the player and, when one
   * arrives, calls `onArrive` (the game makes them greet). Far away they stroll back home.
   * Pass `player = null` while driving or in menus.
   */
  update(
    dt: number,
    player: Pos | null = null,
    onArrive?: (npc: StoryNpc) => boolean | void,
  ): void {
    for (const f of this.figures.values()) {
      const root = f.model.root;
      if (!root.visible) continue;
      f.greetCooldown = Math.max(0, f.greetCooldown - dt);
      let speed = 0;
      let tx = f.npc.home.x;
      let tz = f.npc.home.z;
      let stopAt = 0.4;
      let face: number | null = null;
      if (player) {
        const dp = Math.hypot(player.x - f.x, player.z - f.z);
        const fromHome = Math.hypot(player.x - f.npc.home.x, player.z - f.npc.home.z);
        if (dp < APPROACH_RANGE && fromHome < MAX_FROM_HOME + 4) {
          tx = player.x;
          tz = player.z;
          stopAt = STOP_DISTANCE;
          face = Math.atan2(player.x - f.x, player.z - f.z);
        } else if (dp > GIVE_UP_RANGE) f.arrived = false;
      }
      const dx = tx - f.x;
      const dz = tz - f.z;
      const d = Math.hypot(dx, dz);
      if (d > stopAt) {
        speed = d > 10 ? WALK * 1.5 : WALK;
        const step = Math.min(d - stopAt, speed * dt);
        f.x += (dx / d) * step;
        f.z += (dz / d) * step;
        face = Math.atan2(dx, dz);
      } else if (player && stopAt === STOP_DISTANCE) {
        if (!f.arrived && f.greetCooldown <= 0) {
          if (onArrive?.(f.npc) !== false) {
            f.arrived = true;
            f.greetCooldown = 30;
          }
        }
      } else if (!player || stopAt < 1) {
        face = face ?? f.npc.yaw;
      }
      root.position.x = f.x;
      root.position.z = f.z;
      if (face !== null) {
        let diff = face - root.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        root.rotation.y += diff * Math.min(1, 8 * dt);
      }
      f.model.animate(dt, speed, false);
    }
  }

  dispose(): void {
    this.group.removeFromParent();
  }
}
