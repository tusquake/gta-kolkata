import type * as THREE from 'three';
import type { Lang } from '../culture/types';
import { landmarkName } from '../world/landmarkSites';
import { LoginStreak, localDay } from './loginStreak';
import { PostcardField } from './postcardField';
import { Postcards } from './postcards';
import { ProgressUi } from './progressUi';
import { Reputation, STREETS_ZONE, zoneAt, tierOf, type DeedKind } from './reputation';
import { Skills, SKILL_NAMES } from './skills';
import { Stats } from './stats';
import { XpState, missionXp, XP_AWARD, type XpSource } from './xp';
import { defaultKV, type KV } from './store';

export interface ProgressHost {
  toast(bengali: string, english: string, kind: 'good' | 'bad' | 'info', ms?: number): void;
  chime(good: boolean): void;
  addMoney(n: number): void;
  sites: readonly { id: string; x: number; z: number }[];
  lang: Lang;
  /** Cheat codes used (persisted by the cheats module). */
  cheatsUsed(): number;
  /** Today's daily challenge is done. */
  dailyDone(): boolean;
  now?: () => Date;
  kv?: KV | null;
}

export interface ProgressTick {
  x: number;
  z: number;
  mode: 'onFoot' | 'driving';
  /** The game's activity label: 'sprinting', 'running', 'walking', 'driving', ... */
  activity: string;
  money: number;
  timeSeconds: number;
}

/**
 * Progression: XP and levels, neighbourhood reputation, daily streak, hidden postcards,
 * statistics and skills. Game code calls the on* hooks and reads the bonus getters; all rules
 * live in the pure modules next to this file.
 */
export class ProgressHub {
  readonly xp: XpState;
  readonly rep: Reputation;
  readonly streak: LoginStreak;
  readonly stats: Stats;
  readonly skills: Skills;
  readonly postcards: Postcards;
  readonly field = new PostcardField();
  readonly ui: ProgressUi;
  private zone = STREETS_ZONE;
  private last: { x: number; z: number } | null = null;
  private clock = 0;
  private startDelay = 2.5;
  private streakDone = false;
  private dailyWas: boolean | null = null;
  private repTimer = 0;

  constructor(private readonly host: ProgressHost) {
    const kv = host.kv === undefined ? defaultKV() : host.kv;
    this.xp = new XpState(kv);
    this.rep = new Reputation(kv);
    this.streak = new LoginStreak(host.now, kv);
    this.stats = new Stats(kv);
    this.skills = new Skills(kv);
    this.postcards = new Postcards(kv);
    this.field.setTaken(this.postcards.toJSON().got);
    this.ui = new ProgressUi(
      {
        xp: this.xp,
        skills: this.skills,
        stats: this.stats,
        rep: this.rep,
        streak: this.streak,
        postcards: this.postcards,
        zoneName: (id) => this.zoneName(id),
      },
      host.lang,
    );
    this.xp.onGain((g) => {
      this.ui.flashGain(g);
      for (const lvl of g.levelUps) {
        const perk = g.perks.find((p) => p.level === lvl);
        this.host.toast(
          `⭐ স্তর ${lvl}!`,
          `Level ${lvl}${perk ? ` · ${perk.text.en} · ${perk.text.bn}` : ''}`,
          'good',
          4800,
        );
        this.host.chime(true);
      }
    });
    this.skills.onLevelUp((id, level) => {
      const n = SKILL_NAMES[id];
      this.host.toast(`💪 ${n.bn} ${level}`, `${n.en} skill is now level ${level}`, 'good', 3200);
    });
  }

  get group(): THREE.Group {
    return this.field.group;
  }

  setLanguage(lang: Lang): void {
    this.ui.setLanguage(lang);
  }

  // ---- bonuses other systems read ------------------------------------------------------------

  /** Fraction of sprint stamina drain saved (level perks + stamina skill). */
  get staminaSaving(): number {
    return Math.min(0.6, this.xp.bonuses.staminaSaving + this.skills.staminaBonus);
  }
  get garageDiscount(): number {
    return this.xp.bonuses.garageDiscount;
  }
  get taxiTips(): number {
    return this.xp.bonuses.taxiTips;
  }
  /** Multiplier for street-stall prices where the player stands (0.9 beloved .. 1.1 notorious). */
  get stallPriceFactor(): number {
    return this.rep.priceFactor(this.zone);
  }
  get currentZone(): string {
    return this.zone;
  }

  private zoneName(id: string): string {
    if (id === STREETS_ZONE) return 'রাস্তাঘাট · Streets';
    const n = landmarkName(id);
    return `${n.bengali} · ${n.english}`;
  }

  award(amount: number, source: XpSource): void {
    this.xp.add(amount, source);
  }

  // ---- game event hooks -----------------------------------------------------------------------

  onMissionComplete(reward: number, isTaxi: boolean): number {
    this.stats.add('missions');
    this.award(missionXp(reward), 'mission');
    this.rep.goodDeed(this.zone, 'mission');
    let tip = 0;
    if (isTaxi && this.taxiTips > 0) {
      tip = Math.round(reward * this.taxiTips);
      if (tip > 0) {
        this.host.addMoney(tip);
        this.host.toast('বকশিশ!', `Taxi tip: +₹${tip}`, 'good', 2400);
      }
    }
    return tip;
  }

  onDiscover(): void {
    this.award(XP_AWARD.discovery, 'discovery');
  }
  onMiniGameWin(): void {
    this.award(XP_AWARD.minigame, 'minigame');
  }
  onPhoto(): void {
    this.stats.add('photos');
    this.award(XP_AWARD.photo, 'photo');
  }
  onEat(): void {
    this.stats.add('foodEaten');
    this.award(XP_AWARD.food, 'food');
    this.rep.goodDeed(this.zone, 'stall');
  }
  onFightWon(): void {
    this.stats.add('fights');
    this.award(XP_AWARD.fight, 'fight');
  }
  /** A punch connected with a fighter. */
  onPunchLanded(): void {
    this.skills.use('strength', 5);
  }
  /** Helping someone (a delivered passenger, a returned item). */
  onHelp(kind: DeedKind = 'help'): void {
    this.rep.goodDeed(this.zone, kind);
  }
  /** Chaos from a crime (outside sacred sites the caller already filters). */
  onCrime(amount: number): void {
    this.rep.crime(this.zone, amount);
  }

  // ---- per frame ------------------------------------------------------------------------------

  update(dt: number, t: ProgressTick): void {
    this.clock = t.timeSeconds;
    this.stats.add('secondsPlayed', dt);
    this.stats.trackMoney(t.money);
    this.stats.max('cheatsUsed', this.host.cheatsUsed());
    this.stats.max('bestStreak', this.streak.best);

    // Distance (ignore teleports and respawns).
    if (this.last) {
      const d = Math.hypot(t.x - this.last.x, t.z - this.last.z);
      if (d < 20) {
        if (t.mode === 'driving') {
          this.stats.add('distanceDriven', d);
          this.skills.use('driving', d / 20);
        } else this.stats.add('distanceWalked', d);
      }
    }
    this.last = { x: t.x, z: t.z };
    if (t.mode === 'onFoot' && t.activity === 'sprinting') this.skills.use('stamina', dt);

    // Postcards.
    const hit = this.postcards.update(t.x, t.z);
    if (hit) this.onPostcard(hit);
    this.field.update(this.clock);

    // Daily challenge finished (edge-triggered, so an already-done day never pays twice).
    const done = this.host.dailyDone();
    if (this.dailyWas !== null && done && !this.dailyWas) {
      this.award(XP_AWARD.daily, 'daily');
    }
    this.dailyWas = done;

    // Neighbourhood: a mood line when you enter somewhere that has an opinion of you.
    this.repTimer += dt;
    if (this.repTimer >= 0.5) {
      this.repTimer = 0;
      const z = zoneAt(this.host.sites, t.x, t.z);
      if (z !== this.zone) {
        this.zone = z;
        const g = tierOf(this.rep.get(z)) === 'neutral' ? null : this.rep.greeting(z);
        const police = this.rep.policeHint(z);
        const line = g ?? police;
        if (line) this.host.toast(line.bn, line.en, this.rep.get(z) < 0 ? 'bad' : 'good', 3200);
        this.rep.flush();
      }
    }

    // First frames after load: the daily streak.
    if (!this.streakDone) {
      this.startDelay -= dt;
      if (this.startDelay <= 0) this.claimStreak();
    }

    this.stats.tick(dt);
    this.skills.flush();
  }

  private claimStreak(): void {
    this.streakDone = true;
    const r = this.streak.claim();
    if (r.kind !== 'claimed') return;
    this.host.addMoney(r.reward.money);
    this.award(r.reward.xp, 'streak');
    this.stats.max('bestStreak', r.best);
    const day = r.streak;
    const lost = r.resetFrom > 1 ? ` (streak of ${r.resetFrom} ended)` : '';
    this.host.toast(
      `🔥 দৈনিক ধারা: ${day} দিন`,
      `Day ${day} streak · +₹${r.reward.money} · +${r.reward.xp} XP${lost}`,
      'good',
      4800,
    );
    this.host.chime(true);
  }

  private onPostcard(hit: NonNullable<ReturnType<Postcards['update']>>): void {
    this.field.take(hit.index);
    this.stats.add('postcards');
    this.award(XP_AWARD.postcard, 'postcard');
    const where = this.zoneName(zoneAt(this.host.sites, hit.x, hit.z));
    this.host.toast(
      `💌 পোস্টকার্ড ${hit.count}/${this.postcards.total}`,
      `Postcard found near ${where.split(' · ')[1] ?? where}`,
      'good',
      2600,
    );
    this.host.chime(true);
    if (hit.reward) {
      this.host.addMoney(hit.reward.money);
      this.award(hit.reward.xp, 'postcard');
      this.host.toast(
        `🎁 ${hit.reward.at}টি পোস্টকার্ড!`,
        `${hit.reward.at} postcards: +₹${hit.reward.money} · +${hit.reward.xp} XP`,
        'good',
        5000,
      );
    }
  }

  /** The local calendar day, for tests and the stats screen. */
  today(): string {
    return localDay((this.host.now ?? (() => new Date()))());
  }

  flush(): void {
    this.stats.flush();
    this.skills.flush();
    this.rep.flush();
  }
}
