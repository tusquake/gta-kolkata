/**
 * Kolkata Guide controller: owns the Puja programme effects, the Bisarjan procession, the Poila
 * Boishakh fair, the street-food quests, phrasebook quizzes and the history trail, persists their
 * progress, and exposes a small view for the Digit5 panel. Rules live in the pure modules next
 * to this file; this class only connects them to the game through `KGuideHost`.
 */
import * as THREE from 'three';
import type { DialogueLine } from '../dialogue/types';
import { lineText } from '../dialogue/language';
import { discoverRadius } from '../world/landmarkTypes';
import { landmarkName, siteById } from '../world/landmarkSites';
import { Procession, bisarjanTime, pointAt, BISARJAN_ROUTE } from './bisarjan';
import {
  FairQuest,
  TREATS,
  TREAT_REWARD_RUPEES,
  TREAT_REWARD_XP,
  fairOpen,
  halkhataFactor,
} from './boishakhFair';
import { Dhak, dhakGain } from './dhak';
import { FestivalWorld } from './festivalWorld';
import {
  FOOD_QUEST,
  FOODIE_ACHIEVEMENT,
  FOODIE_REWARD_RUPEES,
  FOODIE_REWARD_XP,
  FoodQuest,
  type FoodQuestDish,
} from './foodQuest';
import {
  HistoryTrail,
  TRAIL_ACHIEVEMENT,
  TRAIL_REWARD_RUPEES,
  TRAIL_REWARD_XP,
  type TrailStop,
} from './historyTrail';
import { QUIZ_LENGTH, QuizSession, generateQuiz, type QuizItem } from './phraseQuiz';
import {
  type ProgrammeItem,
  type PujaDayInfo,
  type Spot,
  programmeNow,
  pujaDay,
  pujaIntensityAt,
} from './pujaWeek';

export type EatResult = 'ok' | 'no-money' | 'unavailable';

export interface KGuideDate {
  year: number;
  dayOfYear: number;
  month: number;
  day: number;
  hour: number;
}

export interface KGuideHost {
  scene: THREE.Object3D;
  date(): KGuideDate;
  /** Player (or vehicle) ground position. */
  position(): Spot;
  /** A menu or mini-game is open: quests pause. */
  blocked(): boolean;
  toast(bengali: string, english: string, kind?: 'good' | 'bad' | 'info', ms?: number): void;
  addMoney(n: number): void;
  award(xp: number): void;
  /** Buys and eats a dish from the food system (checks wallet and season). */
  eat(foodId: string): EatResult;
  unlock(achievementId: string): void;
  conversationLang(): 'bn' | 'hi';
  /** Ids of dialogue lines the player has heard, and every line (for wrong answers). */
  heardIds(): string[];
  lines(): DialogueLine[];
  /** Extra pedestrians for crowded festival days. */
  setCrowdExtra(n: number): void;
  /** Shop price multiplier (halkhata day). */
  setShopFactor(f: number): void;
  storage: Storage | null;
}

const KEY = 'gta-kolkata:kguide:v1';
/** Rewarded quizzes per real day, so quizzes cannot be farmed. */
export const QUIZ_REWARDS_PER_DAY = 3;
const NO_MONEY_COOLDOWN = 25;

interface QuizStats {
  day: string;
  rewarded: number;
  played: number;
  bestStreak: number;
}

export interface TrackedSpot extends Spot {
  label: string;
}

export class KolkataGuide {
  readonly world = new FestivalWorld();
  readonly food = new FoodQuest();
  readonly trail = new HistoryTrail();
  readonly fair = new FairQuest();
  readonly procession = new Procession();
  quiz: QuizSession | null = null;
  quizStats: QuizStats = { day: '', rewarded: 0, played: 0, bestStreak: 0 };
  /** Last quiz result text for the panel. */
  quizNote = '';
  tracked: TrackedSpot | null = null;
  info: PujaDayInfo | null = null;
  fairIsOpen = false;
  /** Bumped whenever quest data changes, so the panel knows to redraw. */
  version = 0;
  private readonly dhak = new Dhak();
  private bisarjanDone = '';
  private crowd = -1;
  private shop = -1;
  private slow = 0;
  private lastFair = false;
  private lastPujaDay = '';
  private noMoney = new Map<string, number>();
  private clock = 0;
  private lineMap: Map<string, DialogueLine> | null = null;

  constructor(private readonly host: KGuideHost) {
    host.scene.add(this.world.group);
    this.load();
  }

  // ---- per-frame ----------------------------------------------------------------------------

  update(dt: number): void {
    this.clock += dt;
    const date = this.host.date();
    const pos = this.host.position();
    const info = pujaDay(date);
    this.info = info;

    // Day-by-day Puja effects: string lights and crowd follow the day's intensity.
    const inten = pujaIntensityAt(info, date.hour);
    this.world.setPujaLights(inten.lights);
    const open = fairOpen(date);
    this.fairIsOpen = open;
    this.world.setFair(open);
    this.fair.syncYear(date.year);
    const extra =
      Math.max(0, Math.round((inten.crowd - 1) * 24)) +
      (open ? 18 : 0) +
      (this.procession.active ? 16 : 0);
    if (extra !== this.crowd) {
      this.crowd = extra;
      this.host.setCrowdExtra(extra);
    }
    const factor = halkhataFactor(date);
    if (factor !== this.shop) {
      this.shop = factor;
      this.host.setShopFactor(factor);
    }
    if (open && !this.lastFair)
      this.host.toast(
        'পয়লা বৈশাখের মেলা শুরু! হালখাতায় ১৫% ছাড়',
        'Poila Boishakh fair is open at the Maidan. Halkhata: 15% off the shop',
        'good',
        5000,
      );
    this.lastFair = open;
    if (info && info.day !== this.lastPujaDay)
      this.host.toast(
        `পুজোর ${info.name.bn}`,
        `Puja ${info.name.en}: ${info.summary.en}`,
        'info',
        5200,
      );
    this.lastPujaDay = info?.day ?? '';

    // Bisarjan procession: starts on Dashami evening, once per year.
    const key = `${date.year}`;
    if (!this.procession.active && this.bisarjanDone !== key && bisarjanTime(info, date.hour)) {
      this.bisarjanDone = key;
      this.procession.start();
      this.save();
      this.version++;
      this.host.toast(
        'বিসর্জনের শোভাযাত্রা শুরু: ঢাকের তালে প্রতিমা চলল নদীর ঘাটে',
        'The Bisarjan procession sets out along Strand Road: walk with it to the ghat',
        'good',
        6000,
      );
    }
    if (this.procession.active) {
      const was = this.procession.phase;
      this.procession.update(dt, pos);
      const idol = this.procession.idol();
      if (this.procession.phase === 'marching')
        this.dhak.update(dt, dhakGain(Math.hypot(idol.x - pos.x, idol.z - pos.z)));
      if (was === 'marching' && this.procession.phase === 'lowering')
        this.host.toast(
          'প্রতিমা ধীরে ধীরে জলে নামছে। আসছে বছর আবার হবে!',
          'The idol is lowered gently into the river. Asche bochhor abar hobe!',
          'info',
          6000,
        );
      if (was !== 'done' && this.procession.phase === 'done') this.finishProcession();
    }
    this.world.update(dt, this.procession, open);

    // Throttled checks (quests, beacons).
    this.slow += dt;
    if (this.slow < 0.2) return;
    this.slow = 0;
    if (!this.host.blocked()) {
      this.checkFood(pos);
      this.checkTrail(pos);
      this.checkFair(pos);
    }
    if (this.tracked && Math.hypot(this.tracked.x - pos.x, this.tracked.z - pos.z) < 12)
      this.tracked = null;
    if (Math.floor(this.clock) % 2 === 0) this.updateBeacons(pos);
  }

  private finishProcession(): void {
    const r = this.procession.reward();
    if (r.walkedWith) {
      this.host.addMoney(r.rupees);
      this.host.award(r.xp);
      this.host.unlock('bhasan-sathi');
      this.host.toast(
        'শোভাযাত্রার সঙ্গী হয়েছেন',
        `You walked with the procession · +₹${r.rupees} · +${r.xp} XP`,
        'good',
        5000,
      );
    } else {
      this.host.toast(
        'বিসর্জন শেষ',
        'The procession has ended. Next year, walk beside the idol to join in',
        'info',
        4500,
      );
    }
    this.version++;
  }

  // ---- food quests --------------------------------------------------------------------------

  private spotOf = (id: string): { x: number; z: number; radius: number } | undefined => {
    const s = siteById(id);
    return s ? { x: s.x, z: s.z, radius: discoverRadius(s) * 0.85 } : undefined;
  };

  private checkFood(pos: Spot): void {
    for (const dish of this.food.candidatesAt(pos.x, pos.z, this.spotOf)) {
      const wait = this.noMoney.get(dish.id) ?? -1;
      if (wait > this.clock) continue;
      const r = this.host.eat(dish.foodId);
      if (r === 'ok') {
        this.food.taste(dish.id);
        this.version++;
        this.host.toast(
          `${dish.name.bn} চেখে দেখলেন`,
          `${dish.name.en} tasted · food quest ${this.food.count}/${this.food.total}`,
          'good',
          3500,
        );
        if (this.food.claim()) {
          this.host.addMoney(FOODIE_REWARD_RUPEES);
          this.host.award(FOODIE_REWARD_XP);
          this.host.unlock(FOODIE_ACHIEVEMENT);
          this.host.toast(
            'কলকাতার খাদ্যরসিক!',
            `Foodie of Kolkata: all 8 dishes tasted · +₹${FOODIE_REWARD_RUPEES} · +${FOODIE_REWARD_XP} XP`,
            'good',
            6000,
          );
        }
        this.save();
        return;
      }
      this.noMoney.set(dish.id, this.clock + NO_MONEY_COOLDOWN);
      if (r === 'no-money')
        this.host.toast(
          `${dish.name.bn}: টাকা কম`,
          `Come back with more rupees to taste ${dish.name.en}`,
          'bad',
          2500,
        );
    }
  }

  // ---- history trail ------------------------------------------------------------------------

  private checkTrail(pos: Spot): void {
    const stop = this.trail.check(pos.x, pos.z, this.spotOf);
    if (!stop || !this.trail.visit(stop.id)) return;
    const n = landmarkName(stop.id);
    this.version++;
    this.host.toast(
      `ইতিহাসের পথ ${this.trail.visited}/${this.trail.total}: ${n.bengali}`,
      stop.card.en,
      'info',
      7000,
    );
    if (this.trail.claim()) {
      this.host.addMoney(TRAIL_REWARD_RUPEES);
      this.host.award(TRAIL_REWARD_XP);
      this.host.unlock(TRAIL_ACHIEVEMENT);
      this.host.toast(
        'ইতিহাসের পথ সম্পূর্ণ!',
        `History trail complete · +₹${TRAIL_REWARD_RUPEES} · +${TRAIL_REWARD_XP} XP`,
        'good',
        6000,
      );
    }
    this.save();
  }

  // ---- fair ---------------------------------------------------------------------------------

  private checkFair(pos: Spot): void {
    if (!this.fairIsOpen) return;
    const t = this.fair.treatAt(pos.x, pos.z);
    if (!t || !this.fair.collect(t.id)) return;
    this.version++;
    this.host.toast(
      `${t.name.bn} পেলেন`,
      `${t.name.en}: fair treats ${this.fair.collected}/${this.fair.total}`,
      'good',
      3000,
    );
    if (this.fair.claim()) {
      this.host.addMoney(TREAT_REWARD_RUPEES);
      this.host.award(TREAT_REWARD_XP);
      this.host.toast(
        'মেলার সব মিষ্টিমুখ হলো!',
        `All five treats found · +₹${TREAT_REWARD_RUPEES} · +${TREAT_REWARD_XP} XP`,
        'good',
        5000,
      );
    }
    this.save();
  }

  // ---- beacons and waypoint ----------------------------------------------------------------

  private updateBeacons(pos: Spot): void {
    const list: { x: number; z: number; color: number }[] = [];
    const near = (p: Spot): boolean => Math.hypot(p.x - pos.x, p.z - pos.z) < 260;
    const next = this.trail.next();
    const ns = next && siteById(next.id);
    if (ns && near(ns)) list.push({ x: ns.x, z: ns.z, color: 0xffd36b });
    for (const q of FOOD_QUEST) {
      const s = siteById(q.spotId);
      if (s && !this.food.has(q.id) && near(s))
        list.push({ x: s.x, z: s.z + s.d / 2 + 4, color: 0xff8a3d });
    }
    if (this.fairIsOpen)
      for (const t of TREATS)
        if (!this.fair.has(t.id)) list.push({ x: t.at.x, z: t.at.z, color: 0xff7aa8 });
    if (this.procession.phase === 'marching') {
      const i = this.procession.idol();
      list.push({ x: i.x, z: i.z, color: 0xfff1b0 });
    }
    this.world.setBeacons(list);
  }

  /** Where the minimap should point: tracked spot, else the procession while it marches. */
  waypoint(): TrackedSpot | null {
    if (this.tracked) return this.tracked;
    if (this.procession.phase === 'marching') {
      const i = this.procession.idol();
      return { x: i.x, z: i.z, label: 'Bisarjan' };
    }
    return null;
  }

  track(spot: Spot, label: string): void {
    this.tracked = { x: spot.x, z: spot.z, label };
    this.version++;
  }

  untrack(): void {
    this.tracked = null;
    this.version++;
  }

  // ---- programme view ----------------------------------------------------------------------

  programme(): { info: PujaDayInfo; now: ProgrammeItem[]; next: ProgrammeItem | null } | null {
    const date = this.host.date();
    const info = pujaDay(date);
    if (!info) return null;
    return { info, ...programmeNow(info, date.hour) };
  }

  // ---- quizzes ------------------------------------------------------------------------------

  private items(ids: Iterable<string>): QuizItem[] {
    if (!this.lineMap) this.lineMap = new Map(this.host.lines().map((l) => [l.id, l]));
    const lang = this.host.conversationLang();
    const out: QuizItem[] = [];
    for (const id of ids) {
      const l = this.lineMap.get(id);
      if (!l) continue;
      const t = lineText(l, lang);
      out.push({ id, script: t.script, romanised: t.romanised, english: t.english });
    }
    return out;
  }

  /** Phrases heard so far. */
  heardCount(): number {
    return this.host.heardIds().length;
  }

  startQuiz(seed = Math.floor(Math.random() * 2 ** 31)): boolean {
    this.lineMap = null;
    const heard = this.items(this.host.heardIds());
    const pool = this.items(this.host.lines().map((l) => l.id));
    const qs = generateQuiz(heard, pool, seed, QUIZ_LENGTH);
    if (!qs.length) {
      this.quizNote = 'Listen to more of the city first: a quiz needs at least 3 heard phrases.';
      this.version++;
      return false;
    }
    this.quiz = new QuizSession(qs);
    this.quizNote = '';
    this.version++;
    return true;
  }

  /** Answers the current question; returns true when it was right. */
  answerQuiz(choice: number): boolean | null {
    const quiz = this.quiz;
    if (!quiz) return null;
    const r = quiz.answer(choice);
    if (!r) return null;
    this.version++;
    if (quiz.done) this.finishQuiz(quiz);
    return r.correct;
  }

  private finishQuiz(quiz: QuizSession): void {
    const day = new Date().toISOString().slice(0, 10);
    if (this.quizStats.day !== day) this.quizStats = { ...this.quizStats, day, rewarded: 0 };
    this.quizStats.played++;
    this.quizStats.bestStreak = Math.max(this.quizStats.bestStreak, quiz.bestStreak);
    const r = quiz.reward();
    let note = `${quiz.correct}/${quiz.questions.length} correct · best streak ${quiz.bestStreak}`;
    if (r.rupees > 0 && this.quizStats.rewarded < QUIZ_REWARDS_PER_DAY) {
      this.quizStats.rewarded++;
      this.host.addMoney(r.rupees);
      this.host.award(r.xp);
      note += ` · +₹${r.rupees} · +${r.xp} XP`;
    } else if (r.rupees > 0) {
      note += ' · daily quiz rewards used up, keep practising!';
    }
    this.quizNote = note;
    this.save();
  }

  endQuiz(): void {
    this.quiz = null;
    this.version++;
  }

  // ---- persistence -------------------------------------------------------------------------

  private save(): void {
    try {
      this.host.storage?.setItem(
        KEY,
        JSON.stringify({
          v: 1,
          food: this.food.toJSON(),
          trail: this.trail.toJSON(),
          fair: this.fair.toJSON(),
          bisarjan: this.bisarjanDone,
          quiz: this.quizStats,
        }),
      );
    } catch {
      /* storage blocked: progress stays in memory */
    }
  }

  private load(): void {
    try {
      const raw = this.host.storage?.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Record<string, unknown>;
      this.food.restore(d.food);
      this.trail.restore(d.trail);
      this.fair.restore(d.fair);
      if (typeof d.bisarjan === 'string') this.bisarjanDone = d.bisarjan;
      const q = d.quiz as Partial<QuizStats> | undefined;
      if (q && typeof q === 'object') {
        this.quizStats = {
          day: typeof q.day === 'string' ? q.day : '',
          rewarded: Number.isFinite(q.rewarded) ? Number(q.rewarded) : 0,
          played: Number.isFinite(q.played) ? Number(q.played) : 0,
          bestStreak: Number.isFinite(q.bestStreak) ? Number(q.bestStreak) : 0,
        };
      }
    } catch {
      /* corrupt save: start fresh */
    }
  }

  /** Dev/test helper: starts the procession now. */
  debugStartProcession(): void {
    this.procession.start();
    this.version++;
  }

  /** Spot of a food quest dish (for tracking from the panel). */
  foodSpot(d: FoodQuestDish): Spot | null {
    const s = siteById(d.spotId);
    return s ? { x: s.x, z: s.z } : null;
  }

  trailSpot(stop: TrailStop): Spot | null {
    const s = siteById(stop.id);
    return s ? { x: s.x, z: s.z } : null;
  }

  dispose(): void {
    this.dhak.dispose();
    this.world.dispose();
  }
}

/** Start of the procession route, for the panel's "show on map" button. */
export const PROCESSION_START: Spot = pointAt(BISARJAN_ROUTE, 0);
