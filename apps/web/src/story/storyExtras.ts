import type { MissionDef } from '../missions/runner';
import {
  Bonds,
  bondContext,
  giftFor,
  missionNpcs,
  type BondRow,
  type GiftSpec,
  type Milestone,
} from './bonds';
import { HIDDEN_SPECS, HiddenTracker, type HiddenSpec, type PlayerAction } from './hiddenMissions';
import { MEDAL_LABEL, MedalBook, formatTime, thresholds } from './medals';
import { STORY_NPCS, type StoryNpc } from './storyNpcs';

/** What the mission log needs to draw medals, replay buttons, hidden entries and bond hearts. */
export interface LogExtras {
  medal(id: string): { icon: string; label: string; detail: string } | null;
  /** Replays are offered for completed missions when nothing else is running. */
  canReplay(id: string): boolean;
  onReplay(id: string): string | void;
  /** Undiscovered hidden missions: shown as "???" with a riddle. */
  hidden(): { total: number; found: number; hints: string[] };
  bonds(): BondRow[];
}

export interface StoryExtrasDeps {
  defs: () => readonly MissionDef[];
  addMoney(n: number): void;
  /** Deducts money if the player has it; false otherwise. */
  spend(n: number): boolean;
  notify(title: string, sub: string, kind: 'good' | 'info' | 'bad'): void;
  /** An integer that changes each in-game day. */
  dayKey(): number;
  hour(): number;
  startMission(id: string): string | void;
  canStartMission(id: string): boolean;
  /** Plays the eating effect for a gifted food (stamina etc. is not applied to the player). */
  onGift?(npc: StoryNpc, gift: GiftSpec): void;
}

/**
 * S04 relationship meters, S07 medals and S08 hidden missions in one place. game.ts creates it,
 * forwards a handful of events and reads `priceFactor`; everything else is pure (see bonds.ts,
 * medals.ts, hiddenMissions.ts).
 */
export class StoryExtras {
  readonly bonds: Bonds;
  readonly medals: MedalBook;
  readonly hidden: HiddenTracker;

  constructor(
    private readonly deps: StoryExtrasDeps,
    stores?: { bonds?: Bonds; medals?: MedalBook; hidden?: HiddenTracker },
  ) {
    this.bonds = stores?.bonds ?? new Bonds();
    this.medals = stores?.medals ?? new MedalBook();
    this.hidden = stores?.hidden ?? new HiddenTracker();
  }

  /** Stall price multiplier from friendships (1 = no discount). */
  get priceFactor(): number {
    return this.bonds.priceFactor();
  }

  // ---- bonds ----------------------------------------------------------------------------

  private pay(npc: StoryNpc, milestones: Milestone[]): void {
    for (const m of milestones) {
      if (m.money > 0) this.deps.addMoney(m.money);
      this.deps.notify(`♥ ${npc.bengali}`, `${npc.english}: ${m.label.en}`, 'good');
    }
  }

  /** The player talked to a story character: the bond grows (daily cap). */
  onTalk(npc: StoryNpc): void {
    const r = this.bonds.talk(npc.id, this.deps.dayKey());
    this.pay(npc, r.milestones);
    this.bonds.flush();
  }

  /** A dialogue context with the bond-unlocked lines, or null (half the time once unlocked). */
  bondLineContext(npc: StoryNpc, roll = Math.random()): string | null {
    return this.bonds.linesUnlocked(npc.id) && roll < 0.5 ? bondContext(npc.speaker) : null;
  }

  giftPrompt(npc: StoryNpc): string {
    const g = giftFor(npc.id);
    if (!this.bonds.canGift(npc.id, this.deps.dayKey())) return '';
    return `6 · উপহার (Gift ${g.en}) · ₹${g.price}`;
  }

  /** Digit6 near a character: buys them a treat. Returns true if it handled the key. */
  gift(npc: StoryNpc, priceFactor = 1): boolean {
    const g = giftFor(npc.id);
    const day = this.deps.dayKey();
    if (!this.bonds.canGift(npc.id, day)) {
      this.deps.notify(
        npc.bengali,
        `${npc.english} has had your treat today. Come back tomorrow`,
        'info',
      );
      return true;
    }
    const price = Math.max(1, Math.round(g.price * priceFactor));
    if (!this.deps.spend(price)) {
      this.deps.notify('টাকা কম', `${g.en} costs ₹${price}`, 'bad');
      return true;
    }
    const r = this.bonds.gift(npc.id, day);
    this.deps.onGift?.(npc, g);
    this.deps.notify(
      `♥ ${npc.bengali}`,
      `You bought ${npc.english} ${g.en} (₹${price}). They are touched`,
      'good',
    );
    this.pay(npc, r.milestones);
    this.bonds.flush();
    return true;
  }

  // ---- missions: bonds, medals ---------------------------------------------------------

  /** A mission was completed (first time or a replay). */
  onMissionComplete(def: MissionDef, seconds: number, score: number): void {
    for (const id of missionNpcs(def)) {
      const npc = STORY_NPCS.find((n) => n.id === id);
      if (npc) this.pay(npc, this.bonds.missionDone(id));
    }
    this.bonds.flush();
    const r = this.medals.record(def, seconds, score);
    if (r.medal) {
      const l = MEDAL_LABEL[r.medal];
      this.deps.notify(
        `${l.icon} ${l.bn} · ${l.en} medal`,
        `${def.title}: ${formatTime(seconds)}${r.upgraded ? ' (new best medal!)' : ''}`,
        'good',
      );
    } else {
      this.deps.notify(
        'মিশন শেষ',
        `${def.title}: ${formatTime(seconds)}. Bronze needs under ${formatTime(thresholds(def).bronze)}`,
        'info',
      );
    }
  }

  // ---- hidden missions -----------------------------------------------------------------

  private announce(found: HiddenSpec[]): void {
    for (const s of found) {
      this.deps.notify(s.found.bn, s.found.en, 'good');
      if (s.text) this.deps.notify(s.text.bn, s.text.en, 'info');
    }
  }

  /** Per frame while walking: secret spots are found just by arriving (inside their hours). */
  update(pos: { x: number; z: number }, onFoot: boolean): void {
    if (!onFoot) return;
    this.announce(this.hidden.check(pos, this.deps.hour(), 'none'));
  }

  /** E or X pressed: reads signboards / talks to hidden people. True when something was found. */
  act(pos: { x: number; z: number }, action: Exclude<PlayerAction, 'none'>): boolean {
    const found = this.hidden.check(pos, this.deps.hour(), action);
    this.announce(found);
    return found.length > 0;
  }

  prompt(pos: { x: number; z: number }): string {
    return this.hidden.prompt(pos, this.deps.hour());
  }

  // ---- mission log model ---------------------------------------------------------------

  logExtras(): LogExtras {
    return {
      medal: (id) => {
        const rec = this.medals.get(id);
        if (!rec) return null;
        const def = this.deps.defs().find((d) => d.id === id);
        const th = def ? thresholds(def) : null;
        const l = rec.medal ? MEDAL_LABEL[rec.medal] : null;
        return {
          icon: l?.icon ?? '⏱',
          label: l ? `${l.bn} · ${l.en}` : 'No medal yet',
          detail: `best ${formatTime(rec.bestTime)}${th ? ` · gold under ${formatTime(th.gold)}` : ''}`,
        };
      },
      canReplay: (id) => this.deps.canStartMission(id),
      onReplay: (id) => this.deps.startMission(id),
      hidden: () => ({
        total: HIDDEN_SPECS.length,
        found: this.hidden.foundCount,
        hints: HIDDEN_SPECS.filter((s) => this.hidden.isHidden(s.missionId)).map((s) => s.hint),
      }),
      bonds: () => this.bonds.rows(STORY_NPCS),
    };
  }
}
